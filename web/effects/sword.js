"use strict";

const SWORD_EFFECT = (() => {
  // Only the two travel phases use speed multipliers. Hover and fade
  // are measured in milliseconds, independently of new keystrokes.
  function swordTiming(cue, s) {
    const pace = cue.beat === "type" ? 0.64 : cue.beat === "rapid" ? 0.8 : 1;
    const wake = Math.round(60 * pace),
      flight = Math.round((114 * pace) / s.cruise);
    const dock = wake + flight,
      turn = dock + s.hover,
      dive = turn + Math.round(52 * pace);
    const hit = dive + Math.round(36 / s.speed);

    return { wake, dock, turn, dive, hit, end: hit + s.fade, fade: s.fade };
  }

  // Local +Y points to the registered tip. The blade keeps its outline.
  // Guard, grip and pommel share the original tail allowance of 0.38 L.
  const SWORD_TIP = 0.62;
  const SWORD_DARK = { body: "#83ffdf", grip: "#31bfab", glow: "#2bffce", trail: "#55fbd2", line: "#bcfff0" };
  const SWORD_LIGHT = { body: "#00ad96", grip: "#006c65", glow: "#0dc7a2", trail: "#0dbea8", line: "#81ffe0" };
  function swordMark(ctx, x, y, angle, length, dark, reveal = 1) {
    if (length <= 0 || reveal <= 0) { return; }
    const ink = dark ? SWORD_DARK : SWORD_LIGHT;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(length, length);
    if (reveal < 1) {
      // Draw the tip out first at full width. Keep the visible silhouette
      // inside the circle reserved for this sword while it emerges.
      ctx.translate(0, -SWORD_TIP * (1 - reveal));
      ctx.beginPath();
      ctx.rect(-0.48, SWORD_TIP - reveal, 0.96, 1.5);
      ctx.clip();
    }
    tapHalo(ctx, 0, 0.04, 0.33, 0.86, ink.glow, dark ? 0.48 : 0.34);
    const grip = clamp(1.35 / length, 0.045, 0.068);
    ctx.fillStyle = ink.grip;
    ctx.fillRect(-grip, -0.344, grip * 2, 0.25);
    ctx.fillStyle = ink.body;
    ctx.beginPath();
    ctx.moveTo(0, SWORD_TIP);
    ctx.lineTo(0.057, 0.496);
    ctx.lineTo(0.063, -0.052);
    ctx.lineTo(0.186, -0.026);
    ctx.lineTo(0.208, -0.081);
    ctx.lineTo(0.082, -0.131);
    ctx.lineTo(-0.082, -0.131);
    ctx.lineTo(-0.208, -0.081);
    ctx.lineTo(-0.186, -0.026);
    ctx.lineTo(-0.063, -0.052);
    ctx.lineTo(-0.057, 0.496);
    ctx.closePath();
    ctx.moveTo(-0.081, -0.313);
    ctx.lineTo(0.081, -0.313);
    ctx.lineTo(0.09, -0.356);
    ctx.lineTo(0.054, -0.38);
    ctx.lineTo(-0.054, -0.38);
    ctx.lineTo(-0.09, -0.356);
    ctx.closePath();
    if (!dark) {
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#007969";
      ctx.lineWidth = Math.min(0.054, 0.86 / length);
      ctx.stroke();
    }
    ctx.fill();
    ctx.restore();
  }

  // The sampled endpoint is the apex of an outward impulse. Pull its
  // origin inwards without crossing the caret or leaving the safe rectangle.
  // Both endpoints and the intervening segment stay within the chosen radius.
  function swordIgnition(apex, mark, bounds, guard, scale) {
    const distance = spanOf(apex, mark);
    const push = Math.max(0, Math.min(52 * scale, 0.58 * distance, distance - guard));
    const t = push / distance;
    return {
      x: clamp(mix(apex.x, mark.x, t), bounds.left, bounds.right),
      y: clamp(mix(apex.y, mark.y, t), bounds.top, bounds.bottom),
    };
  }

  // Draw and sweep use one continuous path from the spawn to the dock.
  // During the draw, advance one grip length while uncovering the blade.
  // The second ease starts before that motion finishes, without a stop.
  function swordDraw(age, wake) {
    return easeStep((age / wake - 0.1) / 0.78);
  }
  function swordPosition(route, age) {
    const { start, apex, control, dock, timing, launch } = route;
    if (age >= timing.dock) { return dock; }
    const { wake, dock: arrival } = timing;
    let t;
    if (launch === "draw") {
      const glide = easeStep((age - 0.48 * wake) / (arrival - 0.48 * wake));
      t = route.lead * swordDraw(age, wake) + (1 - route.lead) * glide;
    } else if (launch === "sweep") {
      const u = clamp(age / arrival);
      t = 1 - (1 - u) ** 2;
    } else {
      if (age <= wake) {
        const push = 1 - (1 - clamp(age / wake)) ** 2.4;
        return { x: mix(start.x, apex.x, push), y: mix(start.y, apex.y, push) };
      }
      t = easeStep((age - wake) / (arrival - wake));
    }
    const k = 1 - t;
    return {
      x: k * k * apex.x + 2 * k * t * control.x + t * t * dock.x,
      y: k * k * apex.y + 2 * k * t * control.y + t * t * dock.y,
    };
  }

  // Keep the whole quadratic curve in the pane, on the side of the chord
  // away from the target. Its closest approach cannot be inside the guard.
  function swordArc(start, dock, mark, bounds, guard, curve) {
    const dx = dock.x - start.x,
      dy = dock.y - start.y,
      d = Math.hypot(dx, dy);
    if (d < 0.001) { return null; }
    const mx = 0.5 * (start.x + dock.x),
      my = 0.5 * (start.y + dock.y);
    const k = clamp(((mark.x - start.x) * dx + (mark.y - start.y) * dy) / (d * d));
    if (Math.hypot(start.x + k * dx - mark.x, start.y + k * dy - mark.y) < guard) { return null; }
    const sign = (my - mark.y) * dx > (mx - mark.x) * dy ? 1 : -1;
    const nx = (-sign * dy) / d,
      ny = (sign * dx) / d;
    const roomX = (nx > 0 ? bounds.right - mx : mx - bounds.left) / Math.max(0.0001, Math.abs(nx));
    const roomY = (ny > 0 ? bounds.bottom - my : my - bounds.top) / Math.max(0.0001, Math.abs(ny));
    const bend = Math.max(0, Math.min(0.84 * d, roomX, roomY)) * curve;
    return { x: mx + nx * bend, y: my + ny * bend };
  }

  // Resolve the route once per click, in chronological order. Prefer the
  // same upper-left station every time. Other stations are only for edges
  // or a neighbouring sword already passing through the approach.
  const SWORD_STATIONS = [
    [-0.56, -0.83],
    [0.56, -0.83],
    [-0.96, -0.28],
    [0.96, -0.28],
    [-0.81, 0.59],
    [0.81, 0.59],
    [-0.3, 0.95],
    [0.3, 0.95],
  ];
  function swordRoute(mark, env, earlier, timing) {
    const s = env.settings,
      rand = cueRandom(mark.seed ^ 0x42f45a1);
    const scale = clamp(env.h / 24, 0.7, 1) * (mark.beat === "type" ? 0.5 : mark.beat === "rapid" ? 0.78 : 1);
    const size = scale * s.size,
      pad = SWORD_TIP * size + 1.5 * scale,
      guard = pad + 2.5 * scale;
    const bounds = { left: pad, right: env.w - pad, top: pad, bottom: env.height - pad };
    const fits = (p) => p.x >= pad && p.y >= pad && p.x <= bounds.right && p.y <= bounds.bottom;
    const radius = s.radius * scale;
    const roll = cueRandom(mark.seed ^ 0x1ea3aba5);
    const spin = (roll() < 0.5 ? -1 : 1) * PI * (1.65 + 0.34 * roll());
    const apices = [];
    for (let i = 0; i < 32; i++) {
      const phi = rand() * PI * 2;
      const distance = Math.sqrt(mix(Math.max(guard, 0.47 * radius) ** 2, radius ** 2, rand()));
      const p = { x: mark.x + distance * Math.cos(phi), y: mark.y + distance * Math.sin(phi) };
      if (fits(p)) { apices.push(p); }
    }
    const stations = SWORD_STATIONS.map(([x, y]) => ({
      x: mark.x + x * 80 * scale,
      y: mark.y + y * 80 * scale,
    })).filter(fits);
    const busy = earlier.filter((other) => other.at + other.route.timing.dive > mark.at);
    // With long holds or rapid repeats the primary stations can all be
    // occupied. Open additional slots at one silhouette's spacing, without
    // changing the launch radius or moving any sword that's already aloft.
    if (busy.length) {
      const step = size * SWORD_TIP * 2 + 6 * scale;
      for (const radius of [80 * scale + step, 80 * scale - step, 80 * scale + 2 * step]) {
        if (radius <= guard * 1.35) { continue; }
        const n = Math.max(3, Math.floor(PI / Math.asin(Math.min(1, step / (2 * radius)))));
        for (let j = 0; j < n; j++) {
          const angle = ((j + 0.5) * 2 * PI) / n;
          const p = { x: mark.x + Math.sin(angle) * radius, y: mark.y - Math.cos(angle) * radius };
          if (fits(p)) { stations.push(p); }
        }
      }
    }
    const alternate = [];
    const probes = swordProbes(busy, mark.at, timing, size);
    for (const dock of stations) {
      // All approaches to this dock share a fixed hover interval. Rule
      // out overlapping holds before testing any of the individual paths.
      const occupied = busy.some(
        ({ at, route }) =>
          at + route.timing.dock < mark.at + timing.dive &&
          mark.at + timing.dock < at + route.timing.dive &&
          spanOf(dock, route.dock) < SWORD_TIP * (size + route.size) + 2,
      );
      let fallbackPlan = null;
      const reach = spanOf(mark, dock);
      const ux = (mark.x - dock.x) / reach,
        uy = (mark.y - dock.y) / reach;
      // The final candidate is a safe point on the line to the station.
      const fallback = Math.min(radius * 0.94, reach * 0.65);
      const spare = { x: mark.x - ux * fallback, y: mark.y - uy * fallback };
      for (const apex of occupied ? [spare] : [...apices, spare]) {
        if (apex !== spare && spanOf(apex, dock) < Math.min(size * 1.35, radius * 0.6)) { continue; }
        const control = swordArc(apex, dock, mark, bounds, guard, s.curve / 100);
        if (!control) { continue; }
        const launch = s.launch;
        const start = launch === "burst" ? swordIgnition(apex, mark, bounds, guard, scale) : apex;
        const heading = Math.atan2(apex.x - control.x, control.y - apex.y);
        const lead = Math.min(0.3, ((1 - SWORD_TIP) * size) / (2 * spanOf(control, apex)));
        const bank = (control.x < apex.x ? 1 : -1) * PI * 0.44;
        const plan = {
          start,
          apex,
          control,
          dock,
          size,
          timing,
          ux,
          uy,
          spin,
          angle: Math.atan2(-ux, uy),
          launch,
          heading,
          lead,
          bank,
          power: s.power,
        };
        fallbackPlan ??= plan;
        if (occupied) { break; }
        if (swordLaneFree(plan, probes)) { return plan; }
        // A shorter kick can fit between nearby launches while retaining
        // the full spin, same arc, destination and hover time.
        if (spanOf(start, apex) > size) {
          const closer = { x: mix(start.x, apex.x, 0.57), y: mix(start.y, apex.y, 0.57) };
          const brief = { ...plan, start: closer };
          if (swordLaneFree(brief, probes)) { return brief; }
        }
      }
      if (fallbackPlan) { alternate.push(fallbackPlan); }
    }
    // Test one backup per station at a few later instants. A crowded
    // editor should never accumulate seconds of queued attacks.
    if (!alternate.length) { return null; }
    for (const wait of [24, 60, 120, 180, 240]) {
      const retry = swordProbes(busy, mark.at + wait, timing, size);
      const next = alternate.find((route) => swordLaneFree(route, retry));
      if (next) {
        return { ...next, wait };
      }
    }
    return null;
  }

  // A strike may share the target during the dive. Sample neighbours only
  // until both are hovering or the first sword dives. The samples are the
  // same for every candidate path and are discarded after this launch.
  function swordProbes(others, at, timing, size) {
    const probes = new Map();
    for (const { at: start, route } of others) {
      const delta = at - start;
      const until = Math.min(timing.dive, route.timing.dive - delta);
      const first = Math.max(0, -delta);
      if (until <= first) { continue; }
      const gap2 = (SWORD_TIP * (size + route.size) + 2) ** 2;
      const limit = Math.min(until, Math.max(timing.dock, route.timing.dock - delta));
      for (let ms = first; ms < limit + 4; ms += 4) {
        const t = Math.min(ms, limit);
        if (!probes.has(t)) { probes.set(t, []); }
        const point = swordPosition(route, delta + t);
        probes.get(t).push({ x: point.x, y: point.y, gap2 });
      }
    }
    return Array.from(probes).reverse();
  }

  function swordLaneFree(route, probes) {
    for (const [t, neighbours] of probes) {
      const p = swordPosition(route, t);
      for (const other of neighbours) {
        if ((p.x - other.x) ** 2 + (p.y - other.y) ** 2 < other.gap2) { return false; }
      }
    }
    return true;
  }

  // Each launch reaches the same upright pose with zero angular velocity.
  // Aim, thrust and fade share one pivot and a fixed point of impact.
  function swordPose(route, mark, age) {
    const { timing: t, size, angle, dock, ux, uy, spin, launch } = route;
    const u = clamp(age / t.dock);
    let roll,
      reveal = 1,
      scale = 1;
    let wake = easeStep(age / (t.wake * 0.38));
    if (launch === "draw") {
      reveal = swordDraw(age, t.wake);
      const settle = easeStep((age - 0.74 * t.wake) / (t.dock - 0.74 * t.wake));
      roll = route.heading * (1 - settle);
    } else if (launch === "sweep") {
      // The whole sword sweeps in side-on, leaning into the bend and
      // banking back a little before coming to rest.
      roll = route.bank * (1 - u) ** 2 * (1 - 1.95 * u);
      wake = easeStep(age / (t.wake * 0.48));
    } else {
      roll = spin * (1 - u) ** 2 * (1 + 0.5 * u - 2.9 * u * u);
      scale = 0.32 + 0.68 * easeStep(age / (t.wake * 0.66));
    }
    const turn = easeStep((age - t.turn) / (t.dive - t.turn));
    const release = easeStep((age - t.hit) / t.fade);
    const length = size * scale * (1 - 0.64 * release);
    const pose = { angle: roll + angle * turn, length, alpha: wake * (1 - release), reveal };
    if (age <= t.dive) {
      return { ...swordPosition(route, age), ...pose };
    }
    const travel = launchProgress((age - t.dive) / (t.hit - t.dive), route.power);
    return {
      ...pose,
      x: mix(dock.x, mark.x - ux * length * SWORD_TIP, travel),
      y: mix(dock.y, mark.y - uy * length * SWORD_TIP, travel),
    };
  }

  // Tie the glow to the rear of this particular blade. Reconstruct its
  // recent path from the cue's own clock so pauses, seeks and slow playback
  // give the same curve as a live click. Never join two launches together.
  function swordHilt(pose) {
    const arm = 0.35 * pose.length;
    return { x: pose.x + Math.sin(pose.angle) * arm, y: pose.y - Math.cos(pose.angle) * arm };
  }
  function swordTrace(route, mark, age) {
    const { timing: t, size } = route;
    const span = 1.28 * t.wake;
    // Let the wake catch the stationary sword. By impact the last turn
    // has slipped off the ribbon, leaving just the straight thrust.
    const clear = route.launch === "draw" ? t.wake * 0.84 : 0;
    let oldest = Math.max(clear, age - span);
    if (age > t.dock) { oldest = Math.max(oldest, Math.min(t.dock, t.dock - span + 1.9 * (age - t.dock))); }
    if (age > t.dive) {
      const thrust = easeStep((age - t.dive) / (t.hit - t.dive));
      oldest = Math.max(oldest, t.dive - span * (1 - thrust));
    }
    if (oldest >= age || (oldest >= t.dock && age <= t.turn)) { return []; }
    const samples = [];
    const reach = size * 2.85;
    const steps = Math.ceil((age - oldest) / 3);
    let distance = 0;
    for (let i = 0; i <= steps; i++) {
      const ms = mix(age, oldest, i / steps);
      const p = swordHilt(swordPose(route, mark, ms));
      const prev = samples.at(-1);
      if (prev) {
        const step = spanOf(prev, p);
        if (step < 0.12) { continue; }
        if (distance + step > reach) {
          const fraction = (reach - distance) / step;
          p.x = mix(prev.x, p.x, fraction);
          p.y = mix(prev.y, p.y, fraction);
        }
        distance += step;
      }
      samples.push({ ...p, distance: Math.min(distance, reach) });
      if (distance >= reach) { break; }
    }
    return samples;
  }
  function swordRibbon(ctx, samples, size, ink, strength) {
    if (samples.length < 2 || strength <= 0) { return; }
    const length = samples.at(-1).distance;
    const alpha = strength * easeStep(length / (0.62 * size));
    const width = Math.max(1.15, 0.098 * size);
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i],
        a = samples[i - 1] ?? p,
        b = samples[i + 1] ?? p;
      const d = spanOf(a, b) || 1;
      p.nx = (a.y - b.y) / d;
      p.ny = (b.x - a.x) / d;
      p.radius = width * (1 - p.distance / length) ** 0.74;
    }
    ctx.save();
    strokeBand(ctx, samples, ink.glow, alpha * 0.075, -2.15, 2.15);
    strokeBand(ctx, samples, ink.trail, alpha * 0.19, -1.34, 1.34);
    strokeBand(ctx, samples, ink.trail, alpha * 0.48, -0.89, 0.89);
    strokeBand(ctx, samples, ink.line, alpha * 0.82, -0.34, 0.34);
    ctx.restore();
  }
  function swordTrail(ctx, route, mark, age, ink) {
    const { timing: t, size } = route;
    const after = Math.min(1.28 * t.wake, t.fade * 0.76);
    if (age >= t.hit + after) { return; }
    const strength = easeStep(age / (t.wake * 0.38)) * (1 - easeStep((age - t.hit) / after));
    swordRibbon(ctx, swordTrace(route, mark, age), size, ink, strength);
  }

  // A brief spray stays at the ignition point as the blade shoots
  // away. Smaller keystroke casts use fewer, shorter flecks.
  function swordBurst(ctx, route, mark, age, ink) {
    const { start, size, timing } = route;
    const u = age / (timing.wake * 1.48);
    if (u <= 0 || u >= 1) { return; }
    const random = cueRandom(mark.seed ^ 0x668c0f1);
    const count = mark.beat === "type" ? 4 : 7;
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(random() * PI * 2);
    ctx.globalAlpha *= easeStep(u * 8) * (1 - easeStep(u));
    const radius = size * (0.32 + 0.58 * u);
    tapHalo(ctx, 0, 0, radius, radius, ink.glow, 0.84 * (1 - u));
    for (let i = 0; i < count; i++) {
      const extent = size * (0.44 + 0.48 * random());
      const lead = extent * (1 - (1 - u) ** 3);
      const tail = lead * (0.35 + 0.65 * u);
      const wide = size * (0.025 + 0.042 * random()) * (1 - u);
      ctx.rotate((2 * PI) / count + 0.42 * (random() - 0.5));
      ctx.fillStyle = i % 3 ? ink.body : ink.trail;
      ctx.beginPath();
      ctx.moveTo(lead, 0);
      ctx.lineTo(mix(lead, tail, 0.33), wide);
      ctx.lineTo(tail, 0);
      ctx.lineTo(mix(lead, tail, 0.33), -wide);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // A narrow slit of light at the sheath. Its centre stays where this
  // sword appeared, then fades as the grip clears it.
  function swordGlint(ctx, route, age, ink) {
    const u = age / route.timing.wake;
    if (u <= 0 || u >= 1.15) { return; }
    const open = easeStep(u / 0.29) * (1 - easeStep((u - 0.48) / 0.67));
    const r = route.size * (0.18 + 0.46 * open);
    ctx.save();
    ctx.globalAlpha *= open;
    ctx.translate(route.start.x, route.start.y);
    ctx.rotate(route.heading);
    tapHalo(ctx, 0, 0, r * 1.44, r * 0.48, ink.glow, 0.85);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(0, -0.17 * r, r, 0);
    ctx.quadraticCurveTo(0, 0.17 * r, -r, 0);
    ctx.fillStyle = ink.body;
    ctx.fill();
    tapOval(ctx, 0, 0, r * 0.65, Math.max(0.48, r * 0.04), ink.line);
    ctx.restore();
  }

  function sword(ctx, env) {
    const ink = env.dark ? SWORD_DARK : SWORD_LIGHT;
    for (let i = 1; i < env.moves.length; i++) {
      const summon = env.moves[i].summon;
      if (!summon) { continue; }
      const mark = env.moves[i],
        { route, wait } = summon;
      const age = env.time - mark.at - wait;
      if (age <= 0 || age >= route.timing.end) { continue; }
      if (route.launch === "burst") { swordBurst(ctx, route, mark, age, ink); }
      if (route.launch === "draw") { swordGlint(ctx, route, age, ink); }
      swordTrail(ctx, route, mark, age, ink);
      const pose = swordPose(route, mark, age);
      ctx.save();
      ctx.globalAlpha *= pose.alpha;
      swordMark(ctx, pose.x, pose.y, pose.angle, pose.length, env.dark, pose.reveal);
      ctx.restore();
    }
  }

  // Plan the route on input, never per frame. Skip a launch instead of
  // queuing unbounded delayed strikes in a small or saturated viewport.
  function start(env) {
    const { b, moves, settings } = env;
    const earlier = [];
    for (const point of moves) {
      if (point.summon) { earlier.push(point.summon); }
    }
    const route = swordRoute(b, env, earlier, swordTiming(b, settings));
    if (!route) { return 0; }
    const wait = route.wait ?? 0;
    b.summon = { at: b.at + wait, route, wait };
    return wait + route.timing.end;
  }

  return { history: 24, overlap: true, start, draw: sword };
})();
