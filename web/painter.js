"use strict";

class TrailPainter {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dirty = null;
  }

  clear() {
    if (!this.dirty) { return; }
    const { x, y, width, height } = this.dirty;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(x, y, width, height);
    this.dirty = null;
  }

  prepare(viewport) {
    const ctx = this.ctx;
    const { width, height, ratio } = viewport;
    const scale = Math.min(ratio, 2, Math.sqrt(8_000_000 / (width * height)));
    const w = Math.ceil(width * scale);
    const h = Math.ceil(height * scale);
    if (this.canvas.width !== w) { this.canvas.width = w; }
    if (this.canvas.height !== h) { this.canvas.height = h; }
    const sx = w / width;
    const sy = h / height;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    return { w, h, sx, sy, scale };
  }

  draw(trails, viewport, now, options) {
    this.clear();
    const ctx = this.ctx;
    if (!ctx || ctx.isContextLost?.()) { return false; }
    const poses = trails.map(trail => ({ rect: trail.rect, corners: trail.sample(now) }));
    if (!poses.some(({ corners }) => corners.some(({ dx, dy }) => Math.hypot(dx, dy) > 0.25))) {
      return false;
    }

    const { w, h, sx, sy, scale } = this.prepare(viewport);
    const glow = poses.length > 32 ? 0 : options.glow;
    const rimWidth = 0.04 + 0.2 * glow;
    const rimBlur = 0.12 + 0.24 * glow;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    let largest = 0;
    ctx.fillStyle = options.ink;
    ctx.lineJoin = "round";
    for (const { rect, corners } of poses) {
      // Stretch the whole caret. On a horizontal jump the two edges stay at
      // rect.y and rect.y + rect.height, even on a one-character move.
      ctx.beginPath();
      for (const [index, { u, v, dx, dy }] of corners.entries()) {
        const x = rect.x + (u + 0.5) * rect.width + dx;
        const y = rect.y + (v + 0.5) * rect.height + dy;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
        if (index === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
      }
      ctx.closePath();
      // Increasing blur alone dilutes the light from a thin, vertical caret.
      // Draw a bright, soft rim behind the full-height ink and a wider bloom.
      const size = Math.max(rect.width, rect.height);
      if (glow) {
        largest = Math.max(largest, size);
        ctx.strokeStyle = options.rim;
        ctx.shadowColor = options.rim;
        ctx.lineWidth = size * rimWidth;
        ctx.shadowBlur = size * rimBlur * scale;
        ctx.globalAlpha = 0.8 * glow;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = glow ? options.shadow : "transparent";
      ctx.shadowBlur = size * glow * scale;
      ctx.fill();
    }

    // Save the previous paint in backing pixels. The stroke scales with the
    // transform, but shadowBlur is already in pixels. Leave room for the wider
    // shadow and antialiasing before rounding outwards at the canvas edges.
    const padding = 2 + largest * (Math.max(sx, sy) * rimWidth / 2 + 3 * scale * Math.max(glow, rimBlur));
    const x = Math.max(0, Math.floor(left * sx - padding));
    const y = Math.max(0, Math.floor(top * sy - padding));
    const x2 = Math.min(w, Math.ceil(right * sx + padding));
    const y2 = Math.min(h, Math.ceil(bottom * sy + padding));
    if (x2 > x && y2 > y) {
      this.dirty = { x, y, width: x2 - x, height: y2 - y };
    }
    return true;
  }
}
