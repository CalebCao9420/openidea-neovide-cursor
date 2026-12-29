"use strict";

// Clockwise from the top left. Offsets are relative to the centre of the caret.
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

class CaretTrail {
  constructor(rect) {
    this.rect = rect;
    this.corners = CORNERS.map(([u, v]) => ({ u, v, dx: 0, dy: 0, duration: 0 }));
    this.started = 0;
    this.initialMs = 0;
    this.pendingJump = null;
  }

  move(rect, now, dragging, motion) {
    const dx = rect.x - this.rect.x;
    const dy = rect.y - this.rect.y;
    if (!dx && !dy) {
      this.rect = rect;
      return;
    }

    // Start the next jump from the current shape, including mid-flight reversals.
    const previous = this.sample(now);
    this.started = now;
    this.rect = rect;
    // Sample every preset at the same instant on the first paint. Using
    // leadingMs here and as the spring duration cancels the response slider.
    const distant = !dragging && Math.hypot(dx, dy) >= rect.height * 4;
    this.initialMs = distant ? 20 : 10;
    this.pendingJump = distant ? motion.jumpMs : null;
    // As in Corner.jump in 30d98f9b2/Neovide-Cursor, compare travel in caret
    // widths and heights to decide which corners lead. See NOTICE.md.
    // A diagonal jump can move many caret widths but only one caret height.
    const across = dx / rect.width;
    const down = dy / rect.height;
    const travel = Math.hypot(across, down);
    const typing = Math.abs(dy) < 0.01 && Math.abs(dx) <= Math.max(8, rect.width * 8, rect.height * 0.6);
    const duration = (typing ? motion.typingMs : motion.jumpMs) * motion.stretch;
    const maxDistance = Math.max(rect.width, rect.height) * 100;
    const ranked = this.corners.map((corner, i) => {
      const x = previous[i].dx - dx;
      const y = previous[i].dy - dy;
      const distance = Math.hypot(x, y) || 1;
      const scale = Math.min(1, maxDistance / distance);
      corner.dx = x * scale;
      corner.dy = y * scale;
      const alignment = -(corner.u * x + corner.v * y) / distance;
      const leading = (corner.u * across + corner.v * down) * Math.SQRT2 / travel > 0.5;
      return { corner, alignment, leading };
    });
    ranked.sort((a, b) => a.alignment - b.alignment);
    ranked.forEach(({ corner, leading }, rank) => {
      corner.duration = leading ? motion.leadingMs : duration * TRAIL.cornerFactors[rank];
    });
  }

  sample(now) {
    // A busy editor can delay the first refresh of a previously hidden frame.
    // Keep one stretched frame after that delay, but never replay after sleep.
    const age = now - this.started;
    if (this.pendingJump && age > 0) {
      const jumpMs = this.pendingJump;
      this.pendingJump = null;
      if (age < jumpMs * 2) {
        this.started = Math.max(this.started, now - this.initialMs * 2);
      }
    }
    const elapsed = Math.max(this.initialMs, now - this.started);
    return this.corners.map(({ u, v, dx, dy, duration }) => {
      // Exact displacement of a critically damped spring released from rest.
      // Absolute time keeps the motion consistent across refresh rates.
      const t = duration ? 4 * elapsed / duration : 0;
      const remaining = (1 + t) * Math.exp(-t);
      return { u, v, dx: dx * remaining, dy: dy * remaining };
    });
  }
}
