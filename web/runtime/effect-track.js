"use strict";

const EFFECTS = {
  ribbon: RIBBON_EFFECT,
  focus: FOCUS_EFFECT,
  flow: FLOW_EFFECT,
  inkbrush: INKBRUSH_EFFECT,
  comet: COMET_EFFECT,
  bounce: BOUNCE_EFFECT,
  guide: GUIDE_EFFECT,
  knife: KNIFE_EFFECT,
  orb: ORB_EFFECT,
  sword: SWORD_EFFECT,
};

function centerOf(rect) {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, h: rect.height };
}

// One track per visible caret in this pane. Only the newest geometry arrives
// from the host. Work in absolute time so repeated snapshots never advance a cue twice.
class EffectTrack {
  constructor(rect) {
    this.rect = rect;
    this.env = null;
  }

  move(rect, now, dragging, options, viewport, hasOrigin) {
    const previous = this.rect;
    this.rect = rect;
    const dx = rect.x - previous.x,
      dy = rect.y - previous.y;
    if (!dx && !dy) { return; }
    const { mode, settings } = options;
    const effect = EFFECTS[mode];
    // API 1.26 sends no key or click events. A short horizontal step
    // looks like typing unless the host provided a selection/split origin.
    const typing = !hasOrigin && !dragging && Math.abs(dy) < 1 && Math.abs(dx) <= Math.max(8, rect.height * 0.7);
    if (mode === "guide" && typing) { return; }
    const b = {
      ...centerOf(rect),
      at: now,
      beat: typing ? "type" : dragging ? "rapid" : "jump",
      seed: Math.floor(Math.random() * 4294967296),
    };
    const h = rect.height;
    const live = this.env && this.env.until > now;
    const moves = live && effect.history ? this.env.moves : [{ ...centerOf(previous), at: now }];
    // Keep an origin before the first live movement. Prune by time as
    // well as count to bound work even during sustained drag and typing.
    if (live && effect.history) {
      while (
        moves.length > 1 &&
        (moves.length > effect.history ||
          (effect.overlap ? moves[1].at + moves[1].duration <= now : moves[1].at < now - 600))
      ) {
        moves.shift();
      }
    }
    const a = moves.at(-1);
    moves.push(b);
    const env = { moves, a, b, distance: spanOf(a, b), h, w: viewport.width, height: viewport.height, settings };
    b.duration = effect.start(env);
    env.until = now + b.duration;
    if (effect.overlap && live) { env.until = Math.max(env.until, this.env.until); }
    this.env = env.until > now ? env : null;
  }

  active(now) {
    if (this.env && now >= this.env.until) { this.env = null; }
    return null !== this.env;
  }
}
