"use strict";

// Shared by the sandbox and the file:// preview. The editor supplies flat
// values. Project only the controls for the selected effect into its track.
// Numeric controls use [default, minimum, maximum, step], choices use the
// first entry as the default. Tests compare every field to the manifest.
const MODE_CONTROLS = {
  flow: {
    style: ["original", "softflow", "silk", "mist"],
    softness: [70, 0, 100, 1],
  },
  knife: {
    count: [1, 1, 8, 1],
    speed: [1, 0.5, 2, 0.1],
    radius: [152, 24, 240, 4],
    curve: [99, 1, 100, 1],
  },
  orb: {
    aim: ["end", "start"],
    size: [38, 16, 52, 2],
    speed: [1, 0.75, 2, 0.05],
    start: [80, 20, 200, 10],
    fade: [200, 50, 1000, 10],
  },
  sword: {
    launch: ["draw", "sweep", "burst"],
    size: [28, 14, 44, 2],
    radius: [152, 36, 240, 4],
    cruise: [1, 0.5, 2, 0.05],
    curve: [62, 0, 100, 1],
    hover: [100, 0, 1000, 10],
    speed: [1, 0.5, 2, 0.05],
    power: [99, 1, 100, 1],
    fade: [240, 50, 400, 10],
  },
};

function settingKey(mode, name) {
  return mode + name[0].toUpperCase() + name.slice(1);
}

function effectSettings(values = {}, theme) {
  const { mode } = values;
  if (typeof mode !== "string" || !Object.hasOwn(EFFECTS, mode)) {
    return { mode: "classic", ...trailSettings(values, theme) };
  }
  const settings = {};
  for (const [name, spec] of Object.entries(MODE_CONTROLS[mode] ?? {})) {
    const value = values[settingKey(mode, name)];
    const [fallback, min, max, step] = spec;
    const valid =
      typeof fallback === "string"
        ? spec.includes(value)
        : Number.isFinite(value) && value >= min && value <= max && (step < 1 || Number.isInteger(value));
    settings[name] = valid ? value : fallback;
  }
  const dark = theme?.dark ?? false;
  const caret = theme?.vars?.["--openidea-fg"] || (dark ? "#e6e6f3" : "#1a1b27");
  return { mode, settings, dark, caret };
}
