"use strict";

const COMET_EFFECT = (() => {
  function star(ctx, x, y, r, color, alpha) {
    if (r < 0.08 || alpha <= 0) { return; }
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + 0.12 * r, y - 0.12 * r, x + r, y);
    ctx.quadraticCurveTo(x + 0.12 * r, y + 0.12 * r, x, y + r);
    ctx.quadraticCurveTo(x - 0.12 * r, y + 0.12 * r, x - r, y);
    ctx.quadraticCurveTo(x - 0.12 * r, y - 0.12 * r, x, y - r);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // Dust positions come from emission order. Seeking to a frame reproduces every spark.
  function comet(ctx, { a, b, age, distance, h, scale, height, dark }) {
    if (distance < 1 || age > 370) { return; }
    if (distance < h * 1.5) {
      const u = clamp(age / 97);
      star(ctx, a.x, a.y - h * (0.32 + 0.45 * u), h * 0.19 * (1 - u), dark ? "#ffe3a1" : "#cf790b", 0.85 * (1 - u));
      return;
    }
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const nx = -dy / distance,
      ny = dx / distance;
    const turn = ((a.y + b.y) * 0.5 - height / 2) * ny >= 0 ? -1 : 1;
    const curve = Math.min(h * 1.45, distance * 0.145) * turn;
    const positionAt = (ms) => {
      const u = 1 - (1 - clamp(ms / 128)) ** 2.6;
      const offset = curve * Math.sin(PI * u);
      return { x: a.x + u * dx + offset * nx, y: a.y + u * dy + offset * ny };
    };
    const tip = positionAt(age);
    const light = dark ? "#ffde81" : "#d97905";
    const intensity = 1 - easeStep((age - 94) / 105);
    if (intensity > 0) {
      const tail = [];
      for (let i = 0; i <= 32; i++) { tail.push(positionAt(age - (32 - i) * 1.65)); }
      const plume = tintAlong(
        ctx,
        tail,
        dark ? ["#ff637600", "#ff8a51a6", "#ffe899"] : ["#ff736000", "#eb625a9f", "#e5840b"],
      );
      ctx.shadowColor = light;
      ctx.shadowBlur = h * scale * 0.42;
      smoothStroke(ctx, tail, h * 0.152, plume, intensity);
    }
    const amount = clamp(Math.round(distance / 6.4), 9, 60);
    ctx.shadowBlur = h * scale * 0.2;
    for (let i = 0; i < amount; i++) {
      const launch = 114 * (1 - (1 - i / amount) ** 0.5);
      const u = (age - launch) / (146 + (80 * ((i * 13) % 31)) / 31);
      if (u < 0 || u >= 1) { continue; }
      const p = positionAt(launch);
      const scatter = Math.sin(i * 2.38) * (0.23 + Math.abs(Math.sin(i * 4.5))) * h * (u * 1.46 + 0.08);
      const x = p.x + nx * scatter + u * h * Math.cos(1.35 * i) * 0.26;
      const y = p.y + ny * scatter + u * u * h * 0.83;
      const size = h * (0.044 + 0.078 * Math.sin(i * 34) ** 2) * (1 - u * 0.68);
      const color = i % 3 === 0 ? (dark ? "#ff927e" : "#d94662") : light;
      const alpha = (1 - easeStep(u)) * (0.82 + 0.18 * Math.cos(i + 8 * u));
      if (i % 6 === 2) {
        star(ctx, x, y, size * 2.3, color, alpha);
      } else {
        circle(ctx, x, y, size, color, alpha);
      }
    }
    ctx.shadowBlur = h * scale * 0.64;
    star(ctx, tip.x, tip.y, h * 0.52, light, intensity);
    circle(ctx, tip.x, tip.y, h * 0.123, dark ? "#fffce3" : "#fffadb", intensity);
  }

  return { draw: comet, start: ({ distance }) => (distance < 1 ? 0 : 370) };
})();
