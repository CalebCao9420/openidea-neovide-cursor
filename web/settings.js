"use strict";

const TRAIL = Object.freeze({
  color: "#FFC0CB",
  lightEdge: "#D52C68",
  darkEdge: "#FF77A6",
  glow: 0.5,
  cornerFactors: [1, 0.9, 0.5, 0.3],
});

// Presets affect motion only. Standard preserves the timing of 0.1.3.
const TRAIL_PRESETS = Object.freeze({
  light:    { stretch: 1.0, jumpMs: 80,  typingMs: 40, leadingMs: 12 },
  standard: { stretch: 1.6, jumpMs: 125, typingMs: 50, leadingMs: 20 },
  smooth:   { stretch: 1.8, jumpMs: 150, typingMs: 65, leadingMs: 30 },
  intense:  { stretch: 2.4, jumpMs: 190, typingMs: 90, leadingMs: 10 },
});

// A saturated, dark ink needs a lighter rim on a dark editor. On light
// backgrounds shade the rim instead. Keep the user's actual fill untouched.
function glowRim(ink, dark) {
  const channels = [1, 3, 5].map(index => {
    const c = parseInt(ink.slice(index, index + 2), 16);
    return Math.round(dark ? c + (255 - c) * 0.42 : c * 0.76);
  });
  return "rgb(" + channels.join(", ") + ")";
}

function trailSettings(values = {}, theme) {
  const base = TRAIL_PRESETS.standard;
  const within = (value, min, max, fallback) =>
    Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  const time = (key, min, max) =>
    Number.isInteger(values[key]) ? within(values[key], min, max, base[key]) : base[key];
  let motion = base;
  if (values.preset === "custom") {
    motion = {
      stretch: within(values.stretch, 1, 2.4, base.stretch),
      jumpMs: time("jumpMs", 80, 200),
      typingMs: time("typingMs", 40, 100),
      leadingMs: time("leadingMs", 8, 32),
    };
  } else if (typeof values.preset === "string" && Object.hasOwn(TRAIL_PRESETS, values.preset)) {
    motion = TRAIL_PRESETS[values.preset];
  }
  // Earlier hosts supply only the colour variable.
  const color = values.trail ?? theme?.vars?.["--openidea-plugin-color-trail"];
  const ink = typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : TRAIL.color;
  const shadow = ink === TRAIL.color ? (theme?.dark ? TRAIL.darkEdge : TRAIL.lightEdge) : ink;
  const glow = values.glowEnabled === false ? 0 : within(values.glow, 0, 1, TRAIL.glow);
  return { motion, ink, shadow, glow, rim: glowRim(shadow, theme?.dark) };
}
