"use strict";

const GUIDE_EFFECT = (() => {
  const GUIDE_LIFETIME = 370;

  // API 1.26 supplies geometry, not document line numbers. Scroll and
  // reflow clear the track, so a screen row is stable during a fade.
  function start({ b, moves }) {
    const row = Math.round(b.y);
    for (let i = moves.length - 2; i > 0; i--) {
      if (Math.round(moves[i].y) === row) {
        moves.splice(i, 1);
        break;
      }
    }
    return GUIDE_LIFETIME;
  }

  function guide(ctx, env) {
    for (let i = env.moves.length - 1; i > 0; i--) {
      const point = env.moves[i];
      const age = env.time - point.at;
      if (age >= GUIDE_LIFETIME) { break; }
      ctx.save();
      paintGuideMark(ctx, point, age, env);
      ctx.restore();
    }
  }

  function paintGuideMark(ctx, b, age, { h, w, scale, dark }) {
    // API 1.26 exposes the viewport edge but not the gutter width.
    const left = 12;
    const t = age / GUIDE_LIFETIME;
    const fade = 1 - easeStep((t - 0.32) / 0.68),
      u = (1 - t) ** 2.5;
    const span = Math.min(h * 8, w * 0.47) * u + h * 0.41;
    const start = Math.max(left - h * 0.48, b.x - span),
      end = Math.min(w - 1, b.x + span);
    const y = b.y + h * 0.49;
    const tone = dark ? "#adf680" : "#438b3c";
    const field = ctx.createLinearGradient(b.x - span, 0, b.x + span, 0);
    field.addColorStop(0, tone + "00");
    field.addColorStop(0.5, tone + "3c");
    field.addColorStop(1, tone + "00");
    ctx.globalAlpha = fade;
    ctx.fillStyle = field;
    ctx.fillRect(start, b.y - h * 0.56, end - start, h * 1.1);
    const line = ctx.createLinearGradient(b.x - span, 0, b.x + span, 0);
    for (const [p, a] of [
      [0, "00"],
      [0.46, "ce"],
      [0.5, "ff"],
      [0.54, "ce"],
      [1, "00"],
    ]) {
      line.addColorStop(p, tone + a);
    }
    ctx.fillStyle = line;
    ctx.shadowBlur = scale * h * 0.22;
    ctx.shadowColor = tone;
    ctx.fillRect(start, y, end - start, Math.max(1.4, h * 0.084));
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(left - 4, b.y);
    ctx.lineTo(left - 10, b.y - 4.5);
    ctx.lineTo(left - 10, b.y + 4.5);
    ctx.closePath();
    ctx.fill();
    const gap = (1 - u) * h * 0.18;
    ctx.fillRect(b.x - 1, b.y - h * 0.5 + gap, 2, h - gap * 2);
  }

  return { history: 64, overlap: true, draw: guide, start };
})();
