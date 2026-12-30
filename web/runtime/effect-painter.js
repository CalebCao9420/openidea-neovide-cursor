"use strict";

// OpenIDEA hides the entire native cursor layer while we acknowledge a
// frame. Paint every insertion point, even for a stationary secondary caret.
function paintEffects(surface, tracks, viewport, now, options) {
  surface.clear();
  const ctx = surface.ctx;
  if (!ctx || ctx.isContextLost?.()) { return false; }
  const active = tracks.filter((track) => track.active(now));
  if (!active.length) { return false; }
  const { width, height } = viewport;
  const { w, h, sx, sy, scale } = surface.prepare(viewport);
  let left = width,
    top = height,
    right = 0,
    bottom = 0;
  for (const { rect, env } of tracks) {
    left = Math.min(left, rect.x - 2);
    top = Math.min(top, rect.y - 2);
    right = Math.max(right, rect.x + rect.width + 2);
    bottom = Math.max(bottom, rect.y + rect.height + 2);
    if (!env) { continue; }
    // Include curves, halos and all launch stations. Clip to the same
    // rectangle we clear on the next frame, including fractional scales.
    const pad = Math.max(8 * env.h, (env.settings.radius ?? 0) + 100, (env.settings.size ?? 0) * 5);
    for (const p of env.moves) {
      left = Math.min(left, options.mode === "guide" ? 0 : p.x - pad);
      top = Math.min(top, p.y - pad);
      right = Math.max(right, p.x + pad);
      bottom = Math.max(bottom, p.y + pad);
    }
  }
  const x = clamp(Math.floor(left * sx), 0, w),
    y = clamp(Math.floor(top * sy), 0, h);
  const x2 = clamp(Math.ceil(right * sx), 0, w),
    y2 = clamp(Math.ceil(bottom * sy), 0, h);
  if (x2 <= x || y2 <= y) { return false; }
  surface.dirty = { x, y, width: x2 - x, height: y2 - y };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x / sx, y / sy, (x2 - x) / sx, (y2 - y) / sy);
  ctx.clip();
  ctx.lineJoin = "miter";
  ctx.lineWidth = 1;
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  const effect = EFFECTS[options.mode];
  for (const { env } of active) {
    ctx.save();
    env.time = now;
    env.age = now - env.b.at;
    env.height = height;
    env.scale = scale;
    env.dark = options.dark;
    effect.draw(ctx, env);
    ctx.restore();
  }
  ctx.fillStyle = options.caret;
  for (const { rect } of tracks) { ctx.fillRect(rect.x, rect.y, rect.width, rect.height); }
  ctx.restore();
  return true;
}
