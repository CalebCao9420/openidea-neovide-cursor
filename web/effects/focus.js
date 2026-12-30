"use strict";

const FOCUS_EFFECT = (() => {
  // Focus never moves the insertion point. At most one halo is visible.
  function focus(ctx, { b, age, distance, h, dark, scale }) {
    if (distance < h * 4 || age >= 305) { return; }
    const t = age / 305;
    const r = h * (0.72 + 1.18 * (1 - t) ** 2.5);
    const alpha = 1 - clamp((t - 0.36) / 0.64) ** 1.4;
    const ink = dark ? "#62f1cb" : "#009689";
    const halo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 1.42);
    halo.addColorStop(0, "#00d2aa00");
    halo.addColorStop(0.6, dark ? "#43f5bf41" : "#04b79532");
    halo.addColorStop(1, "#39ebcb00");
    circle(ctx, b.x, b.y, r * 1.42, halo, alpha);
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.strokeStyle = ink;
    ctx.shadowBlur = 6 * scale;
    ctx.shadowColor = ink;
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const start = (i * PI) / 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, start + 0.18, start + PI / 2 - 0.18);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4 * alpha;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 1.24, 0, 2 * PI);
    ctx.stroke();
  }

  return { draw: focus, start: ({ distance, h }) => (distance < h * 4 ? 0 : 305) };
})();
