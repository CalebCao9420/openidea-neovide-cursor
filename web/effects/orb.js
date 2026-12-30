"use strict";

const ORB_EFFECT = (() => {
  // Only movement and the initial impact follow the speed control. The two
  // envelopes use milliseconds on the replay clock, independent of later input.
  const ORB_CLIP = { ms: 200, pass: 0.31, hit: 0.59, peak: 0.66, nearTravel: 0.18, nearPeak: 0.23 };
  function orbTiming({ close, length }, orbSettings) {
    const { start, fade, speed } = orbSettings;
    const motion = ORB_CLIP.ms / speed;
    const travel = length < 0.01 ? 0 : (close ? ORB_CLIP.nearTravel : ORB_CLIP.hit) * motion;
    const hit = start + travel;
    const peak = close ? hit + ORB_CLIP.nearPeak * motion : start + ORB_CLIP.peak * motion;
    return { start, motion, travel, hit, peak, fade, end: peak + fade };
  }

  function castGeometry(a, b, h, orbSettings) {
    const toCaret = orbSettings.aim === "end";
    const origin = toCaret ? a : b,
      target = toCaret ? b : a;
    const dx = target.x - origin.x,
      dy = target.y - origin.y;
    const length = Math.hypot(dx, dy);
    const typing = b.beat === "type";
    const scale = clamp(h / 21, 0.73, 1.08) * (typing ? 0.47 : b.beat === "rapid" ? 0.76 : 1);
    const radius = orbSettings.size * 0.5 * scale;
    const close = length < Math.max(h * 1.45, 2.3 * radius);
    return { close, typing, target, radius, origin, length, angle: Math.atan2(dy, dx) };
  }

  // Every stroke is constructed here. No textures or frame caches are required.
  function sparkInk(dark) {
    return dark
      ? { edge: "#00baff", mid: "#15f3ff", core: "#f4ffff", hot: "#d5ffff", glow: "#00e9ff", dust: "#81ffff" }
      : { edge: "#007bbd", mid: "#00cfe7", core: "#f7ffff", hot: "#abfcff", glow: "#00a9e7", dust: "#0089be" };
  }

  function ionRing(ctx, x, y, r, u, ink, spin, dark) {
    if (u < 0 || u >= 1) { return; }
    const flare = 1 - (1 - u) ** 3;
    const rr = r * (0.53 + flare * 0.85);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin - 0.75 * u);
    ctx.globalAlpha *= 1 - easeStep((u - 0.59) / 0.41);
    tapHalo(ctx, 0, 0, rr * 1.8, rr * 1.8, ink.glow, 0.49 * (1 - u));
    if (u < 0.28) {
      const k = 1 - easeStep(u / 0.28);
      tapOval(ctx, 0, 0, rr * k, rr * 0.94 * k, ink.mid);
      tapOval(ctx, 0, 0, 0.84 * rr * k, 0.8 * rr * k, ink.core);
    }
    for (let i = 0; i < 4; i++) {
      const arc = [1.69, 1.07, 1.32, 1.26][i] * (1 - 0.8 * u * u);
      const angle = [0, 1.86, 3.26, 4.85][i] + u * 0.28;
      const band = (0.34 - 0.28 * u) * r;
      const size = rr * (1 + 0.12 * Math.sin(spin + i * 3.8));
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, arc);
      ctx.quadraticCurveTo(
        Math.cos(arc) * (size - band),
        Math.sin(arc) * (size - band),
        Math.cos(arc * 0.81) * (size - band * 0.94),
        Math.sin(arc * 0.81) * (size - band * 0.94),
      );
      ctx.arc(0, 0, size - band, arc * 0.81, arc * 0.39, true);
      ctx.lineTo((size + band * 0.16) * Math.cos(arc * 0.45), (size + band * 0.16) * Math.sin(arc * 0.45));
      ctx.lineTo((size - band * 0.76) * Math.cos(arc * 0.35), (size - band * 0.76) * Math.sin(arc * 0.35));
      ctx.closePath();
      ctx.strokeStyle = dark ? ink.mid : ink.edge;
      ctx.lineWidth = (dark ? 0.045 : 0.092) * r;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.fillStyle = ink.hot;
      ctx.fill();
      if (i % 2 === 0) { tapOval(ctx, size + r * 0.22, 0, r * 0.07, r * 0.18, ink.mid, 1, 0.45); }
      ctx.restore();
    }
    ctx.restore();
  }

  function sparkComet(ctx, x, r, length, u, ink, alpha, dark) {
    if (alpha <= 0) { return; }
    const l = Math.max(1.05, Math.min(12, (length / r) * 0.8));
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(r, r * 0.68);
    ctx.globalAlpha *= alpha;
    const curl = 0.28 * Math.sin(u * 27 + 0.5);
    tapHalo(ctx, -0.44 * l, 0, l * 0.51 + 1.32, 1.73, ink.glow, 0.66);
    tapHalo(ctx, 0, 0, 1.84, 1.73, ink.glow, 0.7);
    ctx.fillStyle = gradient(ctx, { x: -l, y: 0 }, { x: 0.6, y: 0 }, [ink.mid + "22", ink.mid, ink.mid, ink.mid]);
    ctx.beginPath();
    ctx.moveTo(-l, curl);
    ctx.bezierCurveTo(-l * 0.73, -0.05 + curl, -l * 0.68, -0.19, -l * 0.45, -0.21);
    ctx.lineTo(-l * 0.5, -0.4 - curl);
    ctx.quadraticCurveTo(-l * 0.3, -0.29, -l * 0.27, -0.58);
    ctx.bezierCurveTo(-l * 0.18, -0.52, -0.89, -1.06, 0.04, -0.95);
    ctx.bezierCurveTo(1.46, -0.88, 1.12, 1.05, -0.03, 0.96);
    ctx.bezierCurveTo(-0.65, 0.91, -l * 0.18, 0.64, -l * 0.29, 0.76 + curl);
    ctx.lineTo(-l * 0.27, 0.51);
    ctx.quadraticCurveTo(-l * 0.48, 0.27, -l * 0.73, 0.41 + curl);
    ctx.lineTo(-l * 0.65, 0.22 + curl);
    ctx.closePath();
    if (!dark) {
      ctx.lineWidth = 0.114;
      ctx.lineJoin = "round";
      ctx.strokeStyle = ink.edge;
      ctx.stroke();
    }
    ctx.fill();
    tapOval(ctx, -0.18, 0, 0.91, 0.74, ink.core, 1, -0.07);
    tapOval(ctx, -0.74, 0.06, 0.66, 0.35, ink.core, 0.86);
    ctx.restore();
  }

  // A thin line of hot particles peels off the broad silhouette and outlives
  // it by a few frames. Motion stays reproducible on a seek in either direction.
  function chargeTrail(ctx, length, r, u, ink, random) {
    const out = 1 - easeStep((u - 0.5) / 0.44);
    if (u <= 0 || out <= 0) { return; }
    const phase = clamp(u / ORB_CLIP.hit);
    const front = phase * (1 + 0.46 * (1 - phase));
    const tail = clamp((u - 0.26) / 0.68);
    const span = length * (front - tail);
    const jitter = 1.5;
    const arc = Math.sin(PI * u * 3.3) * r * jitter * 0.22;
    const yAt = (t) => Math.sin(t * PI) * arc;
    ctx.save();
    ctx.translate(tail * length, 0);
    ctx.globalAlpha *= out;
    const points = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      points.push([span * t, yAt(t) + jitter * r * (random() - 0.5) * 0.095 * Math.sin(PI * t)]);
    }
    ctx.beginPath();
    for (const p of points) { ctx.lineTo(p[0], p[1]); }
    ctx.strokeStyle = gradient(ctx, { x: 0, y: 0 }, { x: span, y: 0 }, [ink.dust + "00", ink.dust + "b0", ink.hot]);
    ctx.lineWidth = 0.102 * r;
    ctx.lineJoin = "round";
    ctx.stroke();
    const amount = Math.min(116, Math.round(16 + length * 0.33));
    for (let i = 0; i < amount; i++) {
      const t = (i + random()) / amount;
      const x = span * t;
      const y = yAt(t) + r * (random() - 0.5) * (0.16 + 0.46 * random());
      const s = (0.013 + 0.056 * random()) * r;
      const fade = (0.15 + random() * 0.85) * Math.min(1, 6 * t);
      tapOval(ctx, x, y, s * 1.45, s, random() > 0.47 ? ink.dust : ink.hot, fade);
    }
    ctx.restore();
  }

  // Draw in a bolt's local frame. The two thin washes keep the white-hot
  // filament legible over both the light editor and dark syntax colours.
  function strokeArc(ctx, points, width, ink, dark) {
    const alpha = ctx.globalAlpha;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) { ctx.lineTo(points[i][0], points[i][1]); }
    ctx.lineJoin = "round";
    ctx.strokeStyle = ink.glow;
    ctx.globalAlpha = alpha * (dark ? 0.13 : 0.09);
    ctx.lineWidth = width * 3.35;
    ctx.stroke();
    ctx.globalAlpha = alpha * (dark ? 0.24 : 0.19);
    ctx.lineWidth = width * 1.85;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineJoin = "miter";
    ctx.miterLimit = 2.7;
    ctx.strokeStyle = dark ? ink.mid : ink.edge;
    ctx.lineWidth = width;
    ctx.stroke();
    if (!dark) {
      ctx.strokeStyle = ink.mid;
      ctx.lineWidth = width * 0.68;
      ctx.stroke();
    }
    ctx.strokeStyle = ink.core;
    ctx.lineWidth = width * (dark ? 0.47 : 0.32);
    ctx.stroke();
  }

  // The arc tips race ahead, then their roots lift off the hit point.
  // Use the cue seed, independent of how many particles the flight drew.
  function orbDischarge(ctx, g, seed, attack, release, ink, dark) {
    if (attack <= 0 || release >= 1) { return; }
    const random = cueRandom(seed ^ 0xd0c5157);
    const r = g.radius;
    const spread = 1 - (1 - release) ** 2;
    const burst = 1 - (1 - attack) ** 2;
    const count = g.typing ? 3 : g.close ? 4 : 5;
    const turn = (2 * PI) / count;
    const base = random() * 2 * PI;
    const scale = g.typing ? 0.72 : g.close ? 0.84 : 1;
    ctx.save();
    ctx.translate(g.target.x, g.target.y);
    ctx.globalAlpha *= easeStep(attack * 1.55);
    tapHalo(ctx, 0, 0, 1.5 * r, 1.5 * r, ink.glow, 0.58 * (1 - easeStep(release * 2.4)));
    for (let i = 0; i < count; i++) {
      const angle = base + (i + 0.38 * (random() - 0.5)) * turn;
      const sign = random() < 0.5 ? 1 : -1;
      const reach = scale * r * (0.81 + 0.34 * random());
      const head = reach * (1.48 * burst + 1.03 * spread);
      const root = reach * (0.09 * burst + 2.31 * release);
      const span = head - root;
      const wave = Math.sin(25 * release + angle * 4.3);
      const width = Math.max(1.35, r * (0.121 + 0.033 * random())) * (1 - 0.62 * release);
      const bend = span * sign * (0.11 + 0.072 * random() + 0.021 * wave);
      const split = 0.32 + 0.11 * random();
      const drift = sign * span * (random() - 0.5) * 0.31;
      const fork = [span * split, bend];
      const kink = [span * 0.71, drift * 0.6 - bend * 0.75];

      ctx.save();
      ctx.rotate(angle + 0.09 * sign * spread);
      ctx.translate(root, 0);
      if (!g.typing && i % 2 === 0) {
        strokeArc(
          ctx,
          [
            fork,
            [span * (split + 0.12), bend * 1.71],
            [span * (split + 0.19), bend * 1.49],
            [span * (split + 0.29), bend * (2.5 + 0.27 * wave)],
          ],
          width * 0.54,
          ink,
          dark,
        );
      }
      strokeArc(
        ctx,
        [
          [0, 0],
          [span * 0.19, -bend * 0.34],
          fork,
          [span * (split + 0.055), -bend * 0.28],
          kink,
          [span * 0.76, drift * 0.82 + bend * 0.32],
          [span, drift - bend * 0.56],
        ],
        width,
        ink,
        dark,
      );
      ctx.restore();
    }
    ctx.restore();
  }

  // Keep the launch and flight in their own frame, then draw the discharge
  // in editor coordinates so every hit stays anchored to its original target.
  function castSpark(ctx, g, age, timing, seed, dark) {
    const { start, hit, peak, fade } = timing;
    const rise = easeStep(age / start);
    const attack = clamp((age - hit) / (peak - hit));
    const release = clamp((age - peak) / fade);
    const ink = sparkInk(dark);
    ctx.globalAlpha *= rise * (1 - easeStep(release));
    const body = 1 - easeStep(0.64 * attack + release * 1.9);
    if (body > 0) {
      const random = cueRandom(seed);
      const spin = random() * PI * 2 + (1 - rise) * 0.95;
      ctx.save();
      ctx.globalAlpha *= body;
      orbFlight(ctx, g, age, timing, g.radius * (0.14 + 0.86 * rise), release, ink, spin, random, dark);
      ctx.restore();
    }
    orbDischarge(ctx, g, seed, attack, release, ink, dark);
  }

  function orbFlight(ctx, g, age, timing, r, release, ink, spin, random, dark) {
    const { origin, target, length, angle, close } = g;
    const { start, motion, travel, hit } = timing;
    const phase = travel > 0 ? clamp((age - start) / travel) : 0;
    const progress = phase * (1 + 0.46 * (1 - phase));
    if (close) {
      ctx.translate(mix(origin.x, target.x, progress), mix(origin.y, target.y, progress));
      const ring = mix(clamp((age - hit) / motion, 0, ORB_CLIP.nearPeak), 1, release);
      ionRing(ctx, 0, 0, r * 0.9, ring, ink, spin, dark);
      tapHalo(ctx, 0, 0, r, r, ink.glow, 0.44);
      tapOval(ctx, 0, 0, r * 0.34, r * 0.34, dark ? ink.hot : ink.edge, 0.7);
      return;
    }

    const u = Math.max(0, (age - start) / motion);
    const spent = clamp((u - ORB_CLIP.hit) / (1 - ORB_CLIP.hit));
    const x = progress * length;
    ctx.translate(origin.x, origin.y);
    ctx.rotate(angle);
    ionRing(ctx, 0, 0, r * 0.88, u / 0.52, ink, spin, dark);
    chargeTrail(ctx, length, r, u, ink, random);
    // Retract the trail at its original speed. Only the light at the hit
    // point lingers, so a long fade never draws a beam across the editor.
    const reach = Math.min(x + r * 0.32, length * 0.78);
    const tail = reach * (1 - easeStep((phase - 0.66) * 1.38 + spent * 1.75));
    const pose = mix(Math.min(u, ORB_CLIP.peak), 1, release);
    const impact = clamp((pose - ORB_CLIP.hit) / (1 - ORB_CLIP.hit));
    const radius = r * (0.55 + 0.48 * easeStep(phase * 4.1)) * (1 - 0.62 * impact);
    sparkComet(ctx, x, radius, tail, pose, ink, 1 - 0.36 * impact, dark);
  }

  function start({ a, b, h, settings }) {
    // Keep coordinates only. Retaining the whole previous cue would link the
    // entire typing session through its origins.
    const g = castGeometry({ x: a.x, y: a.y }, { x: b.x, y: b.y, beat: b.beat }, h, settings);
    b.cast = g;
    b.timing = orbTiming(g, settings);
    return b.timing.end;
  }

  function orb(ctx, env) {
    for (let i = 1; i < env.moves.length; i++) {
      const b = env.moves[i],
        age = env.time - b.at;
      if (age <= 0 || age >= b.duration) { continue; }
      const g = b.cast,
        timing = b.timing;

      ctx.save();
      ctx.globalAlpha = g.typing ? 0.88 : 1;
      castSpark(ctx, g, age, timing, b.seed, env.dark);
      ctx.restore();
    }
  }

  return { history: 32, overlap: true, start, draw: orb };
})();
