"use strict";

class TrailPainter {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.painted = false;
  }

  clear() {
    if (!this.painted) { return; }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.painted = false;
  }

  draw(trails, viewport, now, options) {
    this.clear();
    const ctx = this.ctx;
    if (!ctx || ctx.isContextLost?.()) { return false; }
    const poses = trails.map(trail => ({ rect: trail.rect, corners: trail.sample(now) }));
    if (!poses.some(({ corners }) => corners.some(({ dx, dy }) => Math.hypot(dx, dy) > 0.25))) {
      return false;
    }

    const { width, height, ratio } = viewport;
    const scale = Math.min(ratio, 2, Math.sqrt(8_000_000 / (width * height)));
    const w = Math.ceil(width * scale);
    const h = Math.ceil(height * scale);
    if (this.canvas.width !== w) { this.canvas.width = w; }
    if (this.canvas.height !== h) { this.canvas.height = h; }
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    this.painted = true;
    const glow = poses.length > 32 ? 0 : options.glow;
    ctx.fillStyle = options.ink;
    ctx.lineJoin = "round";
    for (const { rect, corners } of poses) {
      // Stretch the whole caret. On a horizontal jump the two edges stay at
      // rect.y and rect.y + rect.height, even on a one-character move.
      ctx.beginPath();
      for (const [index, { u, v, dx, dy }] of corners.entries()) {
        const x = rect.x + (u + 0.5) * rect.width + dx;
        const y = rect.y + (v + 0.5) * rect.height + dy;
        if (index === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
      }
      ctx.closePath();
      // Increasing blur alone dilutes the light from a thin, vertical caret.
      // Draw a bright, soft rim behind the full-height ink and a wider bloom.
      const size = Math.max(rect.width, rect.height);
      if (glow) {
        ctx.strokeStyle = options.rim;
        ctx.shadowColor = options.rim;
        ctx.lineWidth = size * (0.04 + 0.2 * glow);
        ctx.shadowBlur = size * (0.12 + 0.24 * glow) * scale;
        ctx.globalAlpha = 0.8 * glow;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = glow ? options.shadow : "transparent";
      ctx.shadowBlur = size * glow * scale;
      ctx.fill();
    }
    return true;
  }
}
