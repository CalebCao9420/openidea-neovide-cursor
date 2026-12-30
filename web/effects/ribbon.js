"use strict";

const RIBBON_EFFECT = (() => {
  // Ribbon has separate leading and trailing phases, plus a twist at the inflection point.
  function ribbon(ctx, { a, b, age, distance, h, dark, scale, w, height }) {
    const reach = clamp(distance / (h * 8));
    const duration = b.duration;
    if (age >= duration || distance < 1) { return; }
    const u = age / duration;
    const front = 1 - (1 - clamp((age + 10) / mix(23, 67, reach))) ** 3;
    const back = u * u * (3 - 2 * u);
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const nx = -dy / distance,
      ny = dx / distance;
    const bend = Math.min(distance * 0.128, h * 2.05) * reach * (dx < 0 ? -1 : 1);
    const amplitude = bend * (1 - 0.7 * back);
    const points = [];
    const radius = Math.min(h * 0.47, distance * 0.26) * (1 - 0.78 * back);
    for (let j = 0; j <= 64; j++) {
      const v = j / 64;
      const t = mix(back, front, v);
      const offset = amplitude * Math.sin(2 * PI * t);
      const change = 2 * PI * amplitude * Math.cos(2 * PI * t);
      const tx = dx + nx * change,
        ty = dy + ny * change;
      const norm = Math.hypot(tx, ty);
      const fold = 0.22 + 0.78 * Math.abs(Math.sin(2 * PI * v - 0.09));
      const width = radius * (Math.sin(v * PI) ** 0.58 * fold + v ** 5 * 0.32);
      points.push({
        x: clamp(a.x + dx * t + nx * offset, 1, w - 1),
        y: clamp(a.y + dy * t + ny * offset, 1, height - 1),
        nx: -ty / norm,
        ny: tx / norm,
        radius: width,
      });
    }
    const ink = gradient(
      ctx,
      points[0],
      points[64],
      dark
        ? ["#348aff", "#5863ff", "#a360ff", "#de45dd", "#ff479c"]
        : ["#237aee", "#4547f8", "#8336ed", "#c833d2", "#ef2383"],
    );
    const alpha = 1 - clamp((u - 0.56) / 0.44) ** 1.5;
    ctx.shadowColor = dark ? "#b058ffaf" : "#9751ff61";
    ctx.shadowBlur = h * 0.58 * scale;
    strokeBand(ctx, points, ink, alpha);
    ctx.shadowBlur = 0;
    strokeBand(ctx, points.slice(0, 33), "#c6edff", 0.45 * alpha, -0.95, -0.64);
    strokeBand(ctx, points.slice(31), "#ffd3fd", 0.48 * alpha, 0.64, 0.97);
    strokeBand(ctx, points, "#ffffff", 0.14 * alpha, -0.14, 0.08);
  }

  return { draw: ribbon, start: ({ distance, h }) => (distance < 1 ? 0 : mix(70, 248, clamp(distance / (h * 8)))) };
})();
