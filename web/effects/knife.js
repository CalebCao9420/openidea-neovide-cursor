"use strict";

const KNIFE_EFFECT = (() => {
  const KNIFE_FLIGHT_GAIN = 3 * 1.8;
  const MAX_KNIFE_WAVES = 4;
  function knifeTiming(cue, settings) {
    const typing = cue.beat === "type",
      quick = cue.beat === "rapid";
    const fly = (typing ? 36 : quick ? 32 : 130) / (settings.speed * KNIFE_FLIGHT_GAIN);
    const hold = typing ? 100 : quick ? 9 : 120;
    const fade = typing ? 300 : quick ? 54 : 120;
    const size = typing ? 1.16 : quick ? 1.68 : 2.66;

    // A separate random stream keeps the wave pattern independent of pane size,
    // blade angles, slider changes and the number of frames already rendered.
    const rand = cueRandom(Math.imul(cue.seed, 0x9e3779b1) ^ 0x681ac453);
    const count = settings.count;
    const waveCount = count === 1 ? 1 : 2 + Math.floor(rand() * (Math.min(count, MAX_KNIFE_WAVES) - 1));
    const sizes = Array(waveCount).fill(1);
    for (let i = waveCount; i < count; i++) { sizes[Math.floor(rand() * waveCount)]++; }

    // Give each wave a visible beat. Stagger its knives slightly, using the
    // same flight duration for every blade, even when replayed in slow motion.
    const waves = [],
      launches = [];
    const stagger = typing || quick ? 2 : 6;
    let start = 0;
    for (const n of sizes) {
      for (let j = 0; j < n; j++) { launches.push(start + (stagger * j) / Math.max(1, n - 1)); }
      const hit = launches.at(-1) + fly;
      waves.push({ start, count: n, last: launches.length - 1, hit });
      const gap = typing ? 18 + rand() * 3 : quick ? 16 + rand() : 54 + rand() * 10;
      start = Math.max(start + gap, hit + 1);
    }
    return { fly, hold, fade, size, count, waves, launches, lastHit: waves.at(-1).hit };
  }

  function knifeSpawns(target, area, settings) {
    const timing = knifeTiming(target, settings);
    const { count, launches, fly } = timing;
    const { radius } = settings;
    const { w, height, h } = area;
    const rand = cueRandom(target.seed);
    const knives = [];
    // Prefer angles with room for the entire knife. Near corners, take the
    // best available direction instead of projecting a point outside the disk.
    for (let i = 0; i < count; i++) {
      let choice,
        best = -1;
      for (let trial = 0; trial < 32; trial++) {
        const angle = 2 * PI * rand(),
          dx = Math.cos(angle),
          dy = Math.sin(angle);
        const edge = Math.min(
          (dx > 0 ? w - target.x : target.x) / Math.max(0.0001, Math.abs(dx)),
          (dy > 0 ? height - target.y : target.y) / Math.max(0.0001, Math.abs(dy)),
        );
        const reach = Math.min(radius, Math.max(0, edge - 3));
        let gap = 2;
        for (const other of knives) { gap = Math.min(gap, Math.hypot(dx - other.dx, dy - other.dy)); }
        const room = Math.min(1, reach / Math.min(radius, h * 4.8));
        const spread = Math.min(1, gap / Math.min(1.34, 3.7 / count));
        // At code-pane edges, prioritize a readable silhouette over separation.
        const readable = reach >= Math.min(radius * 0.85, h * 1.68);
        const score = room * spread + (readable ? 1 : 0);
        if (score > best) {
          best = score;
          choice = { angle, dx, dy, reach };
        }
        if (score >= 2) { break; }
      }
      const length = Math.min(h * timing.size, choice.reach * 0.52);
      const distance = (choice.reach - length) * (0.22 + 0.78 * Math.sqrt(rand()));
      const launch = launches[i],
        hit = launch + fly;
      // Vary the bank without consuming the random draws for the next origin.
      const side = (target.seed + i) & 1 ? 1 : -1;
      const roll = side * (0.8 + 0.14 * Math.sin(choice.angle * 5));
      const lift = 0.76 + 0.095 * Math.cos(choice.angle * 3);
      knives.push({ ...choice, length, distance, launch, hit, roll, lift });
    }
    return { ...timing, knives, curve: settings.curve };
  }

  // This is the free end of a pinned strip. Its first deflection is about
  // 2–3 CSS pixels for a full-size knife, then it settles without a tip wobble.
  const KNIFE_QUIET_AT = 3;
  function knifeFlex(dt, side) {
    if (dt <= 0 || dt >= 92) { return 0; }
    const settle = Math.exp(-dt / 34) * (1 - easeStep((dt - 60) / 32));
    return side * 4.7 * Math.sin((2 * PI * dt) / 42) * settle;
  }

  function knifePose(target, k, volley, t, mayFlex) {
    const dt = t - k.hit;
    // All blades on this character stay pinned until its final wave lands.
    // A later keystroke has its own clock and cannot restart this fade.
    const fadeAge = t - volley.lastHit - volley.hold;
    if (t < k.launch || fadeAge >= volley.fade) { return null; }
    const u = dt >= 0 ? 1 : clamp((t - k.launch) / volley.fly);
    const progress = launchProgress(u, volley.curve);
    const d = k.distance * (1 - progress);
    const bank = easeStep(progress);
    return {
      x: target.x + k.dx * d,
      y: target.y + k.dy * d,
      angle: k.angle,
      length: k.length,
      lift: k.lift - 0.29 * (1 - bank),
      roll: k.roll * (0.69 + 0.31 * bank),
      flex: mayFlex ? knifeFlex(dt, Math.sign(k.roll)) : 0,
      contact: easeStep((progress - 0.5) * 2),
      alpha: (0.78 + 0.22 * easeStep(u / 0.2)) * (1 - easeStep(fadeAge / volley.fade)),
    };
  }

  // Rotate a point around the blade spine, lift the grip out of the editor
  // plane and project it. Keep the entire model within the old radius budget.
  const KNIFE_FOCAL_LENGTH = 235;
  const KNIFE_SCALE = 0.89;
  function knifeView(p) {
    const cr = Math.cos(p.roll),
      sr = Math.sin(p.roll);
    const cl = Math.cos(p.lift),
      sl = Math.sin(p.lift);
    return (x, y = 0, z = 0) => {
      const u = x / 100;
      const bend = p.flex * u * u * (3 - u) * 0.5;
      const across = y * cr - z * sr + bend,
        above = y * sr + z * cr;
      const depth = x * sl + above * cl;
      const zoom = KNIFE_SCALE / (1 - depth / KNIFE_FOCAL_LENGTH);
      return { x: (x * cl - above * sl) * zoom, y: across * zoom, zoom };
    };
  }

  // One flat piece of steel, tapering from the shoulders to a pierced tail.
  const KNIFE_EYE_X = 88.5;
  const EYE_CURVE = Array.from({ length: 29 }, (_, i) => {
    const angle = ((-144 + (288 * i) / 28) * PI) / 180;
    return [KNIFE_EYE_X + 11.5 * Math.cos(angle), 11.5 * Math.sin(angle)];
  });
  const EYE_HOLE = Array.from({ length: 24 }, (_, i) => {
    const angle = (2 * PI * i) / 24;
    return [KNIFE_EYE_X + 7.4 * Math.cos(angle), 7.4 * Math.sin(angle)];
  });
  function knifeShadow(ctx, p, dark, scale) {
    if (!p || !p.contact || p.length < 28) { return; }
    const x = Math.cos(p.angle),
      y = Math.sin(p.angle);
    const lift = Math.sin(p.lift),
      run = Math.cos(p.lift);
    const unit = (p.length * KNIFE_SCALE) / 100;
    const shade = dark ? "#00020a" : "#152648";
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = p.alpha * p.contact * (dark ? 0.24 : 0.11);
    ctx.fillStyle = shade;
    ctx.shadowColor = shade;
    ctx.shadowBlur = scale * 2.4;
    ctx.transform((x * run + 0.16 * lift) * unit, (y * run + 0.31 * lift) * unit, -y * unit, x * unit, 0, 0);
    const wing = 12.5 * Math.cos(p.roll),
      tail = p.flex * 0.83;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(28, -wing);
    ctx.lineTo(80, tail - 5.5);
    ctx.arc(KNIFE_EYE_X, tail, 10, PI + 0.58, PI - 0.58);
    ctx.lineTo(28, wing);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function paintKnife(ctx, p, dark, scale) {
    if (!p || p.alpha <= 0 || p.length <= 0) { return; }
    const project = knifeView(p);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(p.length / 100, p.length / 100);
    ctx.globalAlpha = p.alpha;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    function contour(points) {
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) { ctx.lineTo(points[i].x, points[i].y); }
      ctx.closePath();
    }
    function facet(points, fill) {
      ctx.beginPath();
      contour(points);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    function edge(from, to, color, width) {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    const tip = project(0);
    const side = Math.sign(p.roll);
    const shoulder = (sign, z) => project(28, sign * 12.6, z);
    const throat = (sign, z) => project(74, sign * 6.4, z);
    const rim = dark ? "#d8e2ec" : "#495766";
    const steel = ctx.createLinearGradient(0, -12, project(100).x, 12);
    const gleam = 0.54 + 0.13 * Math.sin(p.angle - 2.6 * p.roll + p.lift);
    steel.addColorStop(0, "#e2eaf0");
    steel.addColorStop(0.3, "#8896a5");
    steel.addColorStop(gleam, "#cbd5df");
    steel.addColorStop(gleam + 0.15, "#9ba9b7");
    steel.addColorStop(1, "#627282");
    // Project both surfaces, including the eye, so the editor is visible through it.
    const top = 1.15;
    for (const z of [-top, top]) {
      const near = z > 0;
      ctx.beginPath();
      contour([
        tip,
        shoulder(-1, z),
        throat(-1, z),
        ...EYE_CURVE.map(([x, y]) => project(x, y, z)),
        throat(1, z),
        shoulder(1, z),
      ]);
      contour(EYE_HOLE.map(([x, y]) => project(x, y, z)));
      ctx.fillStyle = near ? steel : "#334151";
      ctx.shadowBlur = near ? 0 : scale * 1.6;
      ctx.shadowColor = dark ? "#b2c9dd58" : "#21314368";
      ctx.fill("evenodd");
      ctx.shadowBlur = 0;
      ctx.strokeStyle = near ? rim : "#374554";
      ctx.lineWidth = near ? 1.18 : 1.52;
      ctx.stroke();
    }
    // Two hard-edged reflections keep a legible flat steel silhouette at text size.
    facet(
      [
        project(31, -side * 11, top),
        project(55, -side * 8, top),
        project(40, side * 3.5, top),
        project(43, -side * 2, top),
      ],
      "#f3f8fb",
    );
    facet(
      [project(55, side * 8, top), project(74, side * 5, top), project(72, -side * 3, top), project(67, side * 2, top)],
      "#65768b",
    );
    // Restrict the grind to the point. The shank and eye share one finish.
    const spine = project(26, 0, 4.4),
      far = shoulder(-side, top),
      near = shoulder(side, top);
    const bright = gradient(ctx, tip, far, ["#f7fbff", "#ccd7e1", "#fbfdff"]);
    const deep = gradient(ctx, tip, near, ["#b5c4d0", "#66778a", "#425465"]);
    facet([tip, far, spine], bright);
    facet([tip, spine, near], deep);
    facet([far, spine, near, project(36, 0, top)], "#92a2b3");
    edge(tip, spine, "#f9fdff", 1.1);
    edge(tip, near, dark ? "#f1f6fd" : "#44576a", 1.32);
    edge(tip, far, dark ? "#e1edf7" : "#586c7c", 1.18);
    edge(near, throat(side, top), "#475969", 1.6);
    edge(far, throat(-side, top), "#f3f8fc", 1.5);
    ctx.restore();
  }

  // Draw one broken accent per wave, with no pile-up during rapid input. The small silhouette changes
  // over the strike, but its direction and shape stay stable when replayed.
  function knifeContact(ctx, b, k, t, dark) {
    const dt = t - k.hit;
    const typing = b.beat === "type";
    const u = dt / (typing ? 26 : 58);
    if (u < 0 || u >= 1 || k.length <= 0) { return; }
    const r = k.length * (typing ? 0.16 : 0.21);
    const drift = 1 - (1 - u) ** 3;
    const spark = dark ? "#ffe3a1" : "#e56a25";
    const light = dark ? "#fffbe9" : "#ffad38";
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(PI + k.angle);
    ctx.scale(r, r);
    // Uneven ink strokes open out, then break away from the point of contact.
    const flick = (angle, reach, hook, ink) => {
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(0.04 + drift * reach, 0);
      ctx.scale((1 - u) * reach, 1 - u);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0.38, -0.025, 0.68, hook);
      ctx.lineTo(0.53, hook * 0.47);
      ctx.lineTo(1, hook * 0.65);
      ctx.quadraticCurveTo(0.41, 0.105, 0, 0);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.restore();
    };
    ctx.globalAlpha = 1 - easeStep(u);
    flick(-0.58, 1.28, -0.23, spark);
    flick(0.48, 0.85, 0.25, light);
    if (!typing) {
      flick(-1.45, 0.67, -0.16, light);
      flick(1.79, 1.08, -0.19, spark);
    }
    if (u < 0.48) {
      ctx.globalAlpha = 1 - easeStep(u / 0.48);
      const flare = 1 - 0.6 * drift;
      ctx.scale(flare, flare);
      ctx.beginPath();
      ctx.moveTo(-0.38, 0);
      ctx.quadraticCurveTo(-0.06, -0.04, 0.03, -0.64);
      ctx.quadraticCurveTo(0.04, -0.06, 0.65, -0.06);
      ctx.quadraticCurveTo(0.08, 0.03, -0.02, 0.47);
      ctx.quadraticCurveTo(-0.04, 0.08, -0.38, 0);
      ctx.fillStyle = light;
      ctx.fill();
    }
    ctx.restore();
  }

  // Keep the positions and seeds of earlier throws until their own fade ends.
  // Resolve crowding at launch, so fading blades cannot restart a stopped tail.
  function knifeBatches(moves) {
    const batches = [];
    const last = moves.length - 1;
    for (let i = 1; i <= last; i++) {
      const b = moves[i];
      const timing = b.volley;
      const land = b.at + timing.lastHit;
      const end = land + timing.hold + timing.fade;
      if (end <= moves[last].at) { continue; }
      // Only successive characters compete for the same small patch of text.
      // Let even a slow final wave land before receding behind the next group.
      const adjacent = b.beat === "type" && moves[i + 1]?.beat === "type";
      const recedeAt = adjacent ? Math.max(land, moves[i + 1].at) : Infinity;
      batches.push({ b, timing, land, end, recedeAt, flexFrom: 0 });
    }
    const total = batches.reduce((sum, shot) => sum + shot.timing.count, 0);
    if (total < KNIFE_QUIET_AT) { return batches; }

    // Only the last tip to land starts a new wobble. If a previous tail is
    // already moving, let it settle over the incoming flight instead of snapping.
    let final = null;
    for (const shot of batches) {
      if (final && final.land > shot.land) {
        shot.flexFrom = shot.timing.count;
        continue;
      }
      if (final) {
        if (final.land >= shot.b.at) {
          final.flexFrom = final.timing.count;
        } else {
          final.settle = shot;
        }
      }
      shot.flexFrom = shot.timing.count - 1;
      final = shot;
    }
    return batches;
  }

  function knife(ctx, env) {
    const { time, dark, scale } = env;
    for (const shot of env.batches) {
      if (time >= shot.end) { continue; }
      const { b, timing: v, settle } = shot;
      const age = time - b.at;

      const damping = settle ? 1 - easeStep((time - settle.b.at) / (settle.land - settle.b.at)) : 1;
      // Each blade has several overlapping steel facets. Reduce their combined
      // opacity smoothly for dense typing trails, leaving single blades untouched.
      const density = (v.count - 1) * easeStep((time - shot.recedeAt) / 110);
      const opacity = 1 / (1 + 0.8 * density);
      const poses = v.knives.map((k, i) => {
        const p = knifePose(b, k, v, age, i >= shot.flexFrom);
        if (p) {
          p.flex *= damping;
          p.alpha *= opacity;
        }
        return p;
      });
      for (const p of poses) { knifeShadow(ctx, p, dark, scale); }
      for (const p of poses) { paintKnife(ctx, p, dark, scale); }
      const impact = v.waves.findLast((wave) => age >= wave.hit);
      if (impact) { knifeContact(ctx, b, v.knives[impact.last], age, dark); }
    }
  }

  function start(env) {
    const { b, settings, moves } = env;
    // Generate all waves once. A new volley never changes a previous blade's path.
    const volley = knifeSpawns(b, env, settings);
    b.volley = volley;
    env.batches = knifeBatches(moves);
    return volley.lastHit + volley.hold + volley.fade;
  }

  return { history: 16, overlap: true, start, draw: knife };
})();
