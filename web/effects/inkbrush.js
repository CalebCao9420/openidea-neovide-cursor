"use strict";

const INKBRUSH_EFFECT = (() => {
  // A pressure-sensitive-looking stroke. The phase is elapsed time, not pointer pressure.
  function inkbrush(ctx, { a, b, age, distance, h, dark, scale, height }) {
    if (distance < 1 || age >= 273) { return; }
    if (distance < h) {
      // One short, tapered pen stroke just below the new character.
      const u = clamp(age / 95);
      const end = easeStep(u * 2.8);
      const y = b.y + h * 0.48;
      ctx.fillStyle = dark ? "#ff9e6e" : "#c23b2a";
      ctx.globalAlpha = 0.76 * (1 - easeStep((u - 0.32) / 0.68));
      ctx.beginPath();
      ctx.moveTo(mix(a.x, b.x, u * u), y);
      ctx.quadraticCurveTo((a.x + b.x) * 0.5, y + 1.9, mix(a.x, b.x, end), y - 0.9);
      ctx.quadraticCurveTo((a.x + b.x) * 0.5, y - 1.4, mix(a.x, b.x, u * u), y);
      ctx.fill();
      return;
    }
    const t = age / 273,
      end = 1 - (1 - clamp((age + 5) / 107)) ** 3;
    const start = easeStep((t - 0.06) / 0.94);
    const opacity = (1 - easeStep((t - 0.4) / 0.6)) * clamp(distance / (3 * h));
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const nx = -dy / distance,
      ny = dx / distance;
    const sign = ((a.y + b.y) * 0.5 - height * 0.5) * ny > 0 ? -1 : 1;
    const bow = Math.min(distance * 0.21, h * 2.25) * sign;
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const v = i / 72,
        u = mix(start, end, v);
      const flex = Math.sin(PI * u) * (1.1 - 0.72 * u);
      const d = bow * flex;
      const bend = bow * ((1.1 - 0.72 * u) * PI * Math.cos(PI * u) - 0.72 * Math.sin(PI * u));
      const tx = dx + nx * bend,
        ty = dy + ny * bend;
      const span = Math.hypot(tx, ty);
      const pressure = (0.08 + 0.96 * Math.sin(PI * u) ** 0.61) * (1.2 - 0.87 * u);
      const radius =
        Math.min(distance * 0.094, h * 0.4) *
        pressure *
        Math.sqrt(1 - start) *
        (0.9 + 0.08 * Math.sin(12 * u) + 0.02 * Math.cos(34 * u)) *
        clamp(v * 10);
      pts.push({ x: a.x + dx * u + nx * d, y: a.y + dy * u + ny * d, nx: -ty / span, ny: tx / span, radius, u });
    }
    const tint = tintAlong(
      ctx,
      pts,
      dark ? ["#da42556a", "#fb7961", "#ff995d", "#ffd09a"] : ["#c3302633", "#b42f3d", "#db5135", "#be2b25"],
    );
    strokeBand(ctx, pts, tint, opacity * 0.94, -0.92, 0.59);
    strokeBand(ctx, pts, tint, opacity * 0.72, 0.66, 0.89);
    for (let n = 0; n < 5; n++) {
      const strand = pts.map((p) => {
        const j = p.radius * (1 + 0.166 * n + 0.036 * Math.sin(23 * p.u + n)) * (n % 2 === 0 ? -1 : 1);
        return { x: p.x + p.nx * j, y: p.y + p.ny * j };
      });
      smoothStroke(
        ctx,
        strand.slice(1 + n * 2, 71 - n),
        Math.max(0.43, h * (0.045 - n * 0.006)),
        tint,
        opacity * (0.85 - n * 0.13),
      );
    }
    const tip = pts.at(-1);
    ctx.shadowBlur = scale * 0.08 * h;
    ctx.shadowColor = dark ? "#ff9465" : "#ce3b2e";
    circle(ctx, tip.x, tip.y, tip.radius * 0.8, dark ? "#ffbc84" : "#c94830", opacity);
  }

  return { draw: inkbrush, start: ({ distance }) => (distance < 1 ? 0 : 273) };
})();
