"use strict";

const FLOW_EFFECT = (() => {
  // The analytical step response preserves velocity at every turn. No frame-rate dependency.
  function flowSample(moves, time) {
    let x = moves[0].x,
      y = moves[0].y;
    for (let i = 1; i < moves.length; i++) {
      const age = time - moves[i].at;
      if (age <= 0) { break; }
      const dx = moves[i].x - moves[i - 1].x,
        dy = moves[i].y - moves[i - 1].y;
      const small = Math.abs(dy) < 1 && Math.abs(dx) < moves[i].h;
      const phase = age / (small ? 20 : 66);
      const step = phase > 6 ? 1 : 1 - Math.exp(-1.42 * phase) * (Math.cos(phase) + 1.42 * Math.sin(phase));
      x += step * dx;
      y += step * dy;
    }
    return { x, y };
  }

  function flow(ctx, { moves, time, age, h, scale, dark, distance }) {
    if (age > 450) { return; }
    const points = [];
    const count = 48;
    const history = 170;
    const start = Math.max(moves[1].at, time - history);
    let length = 0;
    for (let i = 0; i <= count; i++) {
      const p = flowSample(moves, mix(start, time, i / count));
      if (i) { length += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y); }
      points.push({ ...p, length });
    }
    if (length < 0.65) { return; }
    const alpha = clamp(length / (h * 1.3)) * clamp((450 - age) / 110);
    const thickness = clamp(length / (h * 9), 0.22, 1) * h;
    const tip = points[count];
    const ink = gradient(
      ctx,
      points[0],
      tip,
      dark ? ["#565dff24", "#3d85ffcc", "#3bc9ff", "#79fff2"] : ["#5146fc29", "#4254e8c9", "#1886db", "#009aa8"],
    );
    points.forEach((p, i) => {
      const before = points[Math.max(0, i - 1)],
        after = points[Math.min(count, i + 1)];
      const dx = after.x - before.x,
        dy = after.y - before.y;
      const span = Math.hypot(dx, dy) || 1;
      const t = p.length / length;
      p.nx = -dy / span;
      p.ny = dx / span;
      p.radius = thickness * (0.155 * Math.sin((t * PI) / 1.4) + 0.055 * t);
    });
    ctx.shadowBlur = h * 0.43 * scale;
    ctx.shadowColor = dark ? "#27d0ffb0" : "#2579e85e";
    strokeBand(ctx, points, ink, alpha);
    ctx.shadowBlur = 0;
    // Two fine outside streamlines compress into the moving tip.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (const p of points) {
        const t = p.length / length;
        const gap = side * thickness * 0.59 * Math.sin(PI * t) * (1 - t * 0.48);
        ctx.lineTo(p.x + p.nx * gap, p.y + p.ny * gap);
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = side < 0 ? 1.6 : 0.95;
      ctx.globalAlpha = 0.84 * alpha;
      ctx.stroke();
    }
    circle(ctx, tip.x, tip.y, Math.min(thickness * 0.19, distance * 0.35), dark ? "#acfffc" : "#009ea5", alpha);
  }

  // The three alternative Flow styles share a causal path. Each sample depends only on earlier
  // destinations, keeping earlier bends stable as new positions arrive.

  function flowLegs(moves, context, softness, kind) {
    const { w, height, h } = context;
    const legs = [];
    for (let i = 1; i < moves.length; i++) {
      const a = moves[i - 1],
        b = moves[i];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const size = Math.hypot(dx, dy);
      if (size < 0.01) { continue; }
      const nx = -dy / size,
        ny = dx / size;
      const typing = size < h && Math.abs(dy) < 1;
      const previous = legs.at(-1);
      const duration = typing ? 76 : 145 + 91 * softness + (kind === "mist" ? 8 : 0);
      // Leave a lane for the returning strand on near-180° reversals. Curve into
      // available space, with zero initial lateral velocity at the new event.
      let turn = 0,
        turnSpan = duration * 0.5;
      if (previous && !typing) {
        const cosine = (dx * previous.dx + dy * previous.dy) / (size * previous.size);
        const freshness = easeStep((duration - (b.at - previous.at)) / 90);
        const weight = easeStep((-cosine - 0.48) / 0.49) * freshness;
        const cross = (previous.dx * dy - previous.dy * dx) / (size * previous.size);
        const space = nx * (w / 2 - a.x) + ny * (height / 2 - a.y);
        const side = Math.abs(cross) > 0.12 ? -Math.sign(cross) : space >= 0 ? 1 : -1;
        // For repeated reversals, let every other stroke return to the baseline.
        // Otherwise the second U-turn retraces the same displaced strand.
        const gap = b.at - previous.at;
        turnSpan = clamp(gap, duration * 0.28, duration * 0.5);
        const reach = Math.min(h * (0.9 + 1.8 * softness), 0.36 * Math.min(size, previous.size));
        const returning =
          easeStep(Math.abs(previous.turn) / reach) * (1 - easeStep((gap - previous.turnSpan) / previous.turnSpan));
        turn = side * weight * reach * (1 - returning);
      }
      const bow = typing
        ? 0
        : Math.min(size * 0.047, h * 0.63) * softness * (kind === "soft" ? 0.45 : 1) * (dx >= 0 ? -1 : 1);
      legs.push({ at: b.at, dx, dy, size, duration, nx, ny, turn, turnSpan, bow });
    }
    return legs;
  }

  function fluidPosition(origin, legs, time) {
    let x = origin.x,
      y = origin.y;
    for (const leg of legs) {
      if (time <= leg.at) { break; }
      const u = (time - leg.at) / leg.duration;
      if (u >= 1) {
        x += leg.dx;
        y += leg.dy;
        continue;
      }
      // Integrated velocity 60 u² (1-u)³. Both velocity and acceleration
      // vanish at either end while overlapping moves blend through corners.
      const p = 1 - (1 - u) ** 4 * (1 + 4 * u + 10 * u * u);
      const v = clamp((time - leg.at) / (2 * leg.turnSpan));
      const offset = leg.turn * 64 * (v * (1 - v)) ** 3 + leg.bow * 4 * p * (1 - p);
      x += p * leg.dx + leg.nx * offset;
      y += p * leg.dy + leg.ny * offset;
    }
    return { x, y };
  }

  // Resample in pixels before rounding. Otherwise a slow turn gets many more
  // samples than a fast straight segment, and a filter barely affects the joint.
  function evenPath(raw, radius) {
    const arc = [0];
    for (let i = 1; i < raw.length; i++) { arc.push(arc[i - 1] + spanOf(raw[i - 1], raw[i])); }
    const length = arc.at(-1);
    if (length < 0.5) { return []; }
    const count = clamp(Math.ceil(length / 2.25), 18, 150);
    const step = length / count;
    let k = 1;
    const uniform = [];
    for (let i = 0; i <= count; i++) {
      const dst = i * step;
      while (k < raw.length - 1 && arc[k] < dst) { k++; }
      const t = clamp((dst - arc[k - 1]) / Math.max(0.00001, arc[k] - arc[k - 1]));
      uniform.push({ x: mix(raw[k - 1].x, raw[k].x, t), y: mix(raw[k - 1].y, raw[k].y, t) });
    }
    // A symmetric Gaussian window preserves straight lines and keeps both
    // endpoints fixed. Its radius tapers near the tail and the current tip.
    const sigma = Math.min(count * 0.21, radius / step);
    return uniform.map((point, i) => {
      const width = Math.min(sigma, i * 0.52, (count - i) * 0.52);
      if (width < 0.35) {
        return { ...point };
      }
      const reach = Math.min(i, count - i, Math.ceil(width * 2.7));
      let x = point.x,
        y = point.y,
        total = 1;
      for (let j = 1; j <= reach; j++) {
        const weight = Math.exp(-0.5 * (j / width) ** 2);
        x += weight * (uniform[i - j].x + uniform[i + j].x);
        y += weight * (uniform[i - j].y + uniform[i + j].y);
        total += 2 * weight;
      }
      return { x: x / total, y: y / total };
    });
  }

  function flowPath(context, kind) {
    const { moves, time, age, h, w, height } = context;
    const softness = context.settings.softness / 100;
    const history = (kind === "soft" ? 153 : kind === "silk" ? 185 : 202) + 31 * softness;
    if (age > history + 246) { return null; }
    const legs = flowLegs(moves, context, softness, kind);
    if (!legs.length) { return null; }
    const start = Math.max(legs[0].at, time - history);
    const raw = [];
    for (let i = 0; i <= 90; i++) {
      const p = fluidPosition(moves[0], legs, mix(start, time, i / 90));
      p.x = clamp(p.x, 2, w - 2);
      p.y = clamp(p.y, 2, height - 2);
      raw.push(p);
    }
    const pts = evenPath(raw, h * (0.16 + 1.74 * softness) * (kind === "silk" ? 1.13 : 1));
    if (!pts.length) { return null; }
    let length = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)],
        next = pts[Math.min(pts.length - 1, i + 1)];
      const span = spanOf(prev, next) || 1;
      p.nx = -(next.y - prev.y) / span;
      p.ny = (next.x - prev.x) / span;
      const left = spanOf(p, prev),
        right = spanOf(p, next);
      p.s = length += left;
      const area2 = Math.abs((p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x));
      const radius = area2 > 0.0001 ? (left * right * span) / (2 * area2) : Infinity;
      p.room = Math.min(h * 2, radius * 0.51);
    }
    // The inside rail of an offset curve folds over if the offset exceeds
    // the local radius of curvature. Ease its width down ahead of the bend.
    for (let i = 1; i < pts.length; i++) {
      pts[i].room = Math.min(pts[i].room, pts[i - 1].room + 0.32 * (pts[i].s - pts[i - 1].s));
    }
    for (let i = pts.length - 2; i >= 0; i--) {
      pts[i].room = Math.min(pts[i].room, pts[i + 1].room + 0.32 * (pts[i + 1].s - pts[i].s));
    }
    if (length < 0.65) { return null; }
    pts.forEach((p) => {
      p.v = p.s / length;
    });
    const opacity = easeStep(length / (h * 1.55));
    const width = h * (0.23 + 0.77 * easeStep(length / (h * 6)));
    return { pts, width, opacity, tip: pts.at(-1), length };
  }

  // Project each short section back onto the same color ramp using distance
  // along the trail. On a U-turn the tip can cross the tail without flipping
  // the gradient. The end of a section and the start of the next share a stop.
  function alongTrail(ctx, points, colors, drawSection) {
    const sections = Math.min(9, Math.max(1, Math.round(points.length / 13)));
    let from = 0;
    for (let i = 1; i <= sections; i++) {
      const to = Math.round(((points.length - 1) * i) / sections);
      const a = points[from],
        b = points[to];
      const span = b.v - a.v;
      const dx = (b.x - a.x) / span,
        dy = (b.y - a.y) / span;
      const origin = { x: a.x - a.v * dx, y: a.y - a.v * dy };
      const end = { x: origin.x + dx, y: origin.y + dy };
      const color =
        spanOf(a, b) < 0.01 ? colors[Math.round(a.v * (colors.length - 1))] : gradient(ctx, origin, end, colors);
      drawSection(points.slice(from, to + 1), color);
      from = to;
    }
  }

  function softflow(ctx, context) {
    const path = flowPath(context, "soft");
    if (!path) { return; }
    const { pts, width, opacity, tip } = path;
    const { dark, scale } = context;
    const colors = dark
      ? ["#4365f43b", "#508af9c4", "#54c5ff", "#79f2ee"]
      : ["#4867eb38", "#456cebba", "#2289d6", "#008f99"];
    for (const p of pts) {
      p.radius = Math.min(0.5 * p.room, width * (0.035 + 0.105 * Math.sin(PI * p.v * 0.72)) * Math.sqrt(p.v));
    }
    ctx.shadowColor = dark ? "#319eff9c" : "#3c9cff54";
    ctx.shadowBlur = width * 0.63 * scale;
    strokeBand(ctx, pts, colors[1], opacity * 0.56);
    ctx.shadowBlur = 0;
    alongTrail(ctx, pts, colors, (section, paint) => {
      strokeBand(ctx, section, paint, opacity * 0.88);
      smoothStroke(ctx, section, width * 0.065, paint, opacity * 0.82);
    });
    for (const sign of [-1, 1]) {
      const rail = pts.map((p) => {
        const spread = Math.min(p.room, width * (0.38 + 0.05 * sign) * Math.sin(PI * p.v) ** 1.1);
        return { x: p.x + sign * p.nx * spread, y: p.y + sign * p.ny * spread, v: p.v };
      });
      alongTrail(ctx, rail, colors, (section, paint) => {
        smoothStroke(ctx, section, Math.max(0.55, width * 0.058), paint, opacity * 0.65);
      });
    }
    circle(ctx, tip.x, tip.y, width * 0.118, dark ? "#95fffa" : "#008997", opacity);
  }

  function silk(ctx, context) {
    const path = flowPath(context, "silk");
    if (!path) { return; }
    const { pts, width, opacity, tip } = path;
    const { dark, scale } = context;
    const inks = dark
      ? ["#8b96ff", "#b995ff", "#edbaff", "#9cd6ff", "#69f2f6"]
      : ["#445ecb", "#7543d4", "#ac45bc", "#5378dd", "#008d9e"];
    // Five hairline strands exchange sides along the path like twisted silk.
    for (let i = -2; i <= 2; i++) {
      const strand = pts.map((p) => {
        const wind = Math.sin(p.v * 1.52 * PI + i * 0.33);
        const curve = (i * 0.31 * wind + 0.12 * Math.cos(PI * p.v)) * Math.sin(PI * p.v);
        const d = curve * Math.min(width, p.room * 1.25);
        return { x: p.x + p.nx * d, y: p.y + p.ny * d, v: p.v };
      });
      const color = inks[i + 2];
      const colors = [color + "20", color + "bb", color, dark ? "#e4edff" : "#5148ac"];
      ctx.shadowColor = color + "80";
      ctx.shadowBlur = scale * width * 0.24;
      const weight = Math.max(0.56, width * (i === 0 ? 0.092 : 0.055));
      smoothStroke(ctx, strand, weight, color, opacity * 0.2);
      ctx.shadowBlur = 0;
      alongTrail(ctx, strand, colors, (section, ink) => {
        smoothStroke(ctx, section, weight, ink, opacity * (i === 0 ? 1 : 0.81));
      });
    }
    circle(ctx, tip.x, tip.y, width * 0.085, dark ? "#fae9ff" : "#8554dc", opacity);
  }

  function mist(ctx, context) {
    const path = flowPath(context, "mist");
    if (!path) { return; }
    const { pts, width, opacity, tip } = path;
    const { dark, scale } = context;
    const colors = dark
      ? ["#17849400", "#19acb5a6", "#33d4b8", "#b3ffe4"]
      : ["#157bba00", "#078eabbd", "#009f89", "#007666"];
    // Nested soft strokes give a continuous falloff, even at a tight bend.
    for (let layer = 7; layer >= 1; layer--) {
      const radius = (layer * width) / 6.4;
      ctx.shadowColor = dark ? "#3dedd5a8" : "#00785d50";
      ctx.shadowBlur = scale * radius * 0.68;
      const start = Math.floor((7 - layer) * 0.062 * pts.length);
      smoothStroke(
        ctx,
        pts.slice(start),
        radius,
        colors[layer > 4 ? 1 : 2],
        opacity * (0.035 + 0.21 * Math.exp(-layer * 0.45)),
      );
    }
    ctx.shadowBlur = 0;
    alongTrail(ctx, pts, colors, (section, ink) => {
      smoothStroke(ctx, section, width * 0.08, ink, opacity * 0.76);
    });
    circle(ctx, tip.x, tip.y, width * 0.1, dark ? "#d2fff2" : "#047c74", opacity * 0.8);
  }

  const styles = { original: flow, softflow, silk, mist };
  return {
    history: 32,
    start: ({ settings }) => (settings.style === "original" ? 450 : 480),
    draw(ctx, env) {
      styles[env.settings.style](ctx, env);
    },
  };
})();
