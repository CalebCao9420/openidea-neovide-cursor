import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createFrame } from "./frame.mjs";

const read = file => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
const { properties } = read("settings.schema.json");
const defaults = Object.fromEntries(Object.entries(properties).map(([key, field]) => [key, field.default]));

// #region Schema and motion
test("English and Chinese catalogs cover the same source strings", () => {
  const en = read("locales/en.json");
  const zh = read("locales/zh.json");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const [source, translation] of Object.entries(en)) {
    assert.equal(translation, source);
    assert.ok(zh[source].trim(), source);
  }
});

test("the settings page translates every control and keeps custom sliders conditional", () => {
  const zh = read("locales/zh.json");
  const { preset } = properties;
  assert.deepEqual(preset.enumOptions.map(option => option.value), preset.enum);
  assert.deepEqual(preset.enumOptions.map(option => zh[option.label]), ["轻盈", "标准", "丝滑", "强烈", "自定义"]);
  for (const field of [...Object.values(properties), ...preset.enumOptions]) {
    for (const text of [field.group, field.title, field.label, field.description]) {
      if (text) { assert.ok(zh[text], text); }
    }
  }
  for (const key of ["stretch", "jumpMs", "typingMs", "leadingMs"]) {
    assert.equal(properties[key].presentation, "slider");
    assert.deepEqual(properties[key].when, { key: "preset", equals: "custom" });
  }
  assert.deepEqual(properties.glow.when, { key: "glowEnabled", equals: true });
});

// Inspect the actual canvas corners of a short jump, below the long-jump threshold.
function sample(values, distance = 60, ms = 55) {
  const frame = createFrame();
  if (values) { frame.settings(values); }
  frame.send(10);
  frame.send(10 + distance);
  frame.tick(ms);
  return frame.paths[0].map(([x]) => x);
}

test("standard keeps the original motion and presets leave custom sliders alone", () => {
  const original = sample();
  assert.deepEqual(sample(defaults), original);
  assert.deepEqual(sample({ ...defaults, preset: "custom" }), original);
  assert.deepEqual(sample({ preset: "standard", stretch: 2.4, jumpMs: 200 }), original);
  const light = sample({ preset: "light" });
  const smooth = sample({ preset: "smooth" });
  const intense = sample({ preset: "intense" });
  assert.ok(light[0] > original[0] && original[0] > smooth[0] && smooth[0] > intense[0]);
  assert.ok(intense[1] > smooth[1]);
});

test("custom controls change the intended edges and reject out-of-range or mistyped values", () => {
  const custom = { preset: "custom" };
  const jump = sample(custom);
  const typing = sample(custom, 8);
  assert.ok(sample({ ...custom, stretch: 2.4 })[0] < jump[0]);
  assert.ok(sample({ ...custom, jumpMs: 200 })[0] < jump[0]);
  assert.ok(sample({ ...custom, typingMs: 100 }, 8)[0] < typing[0]);
  assert.deepEqual(sample({ ...custom, typingMs: 100 }), jump);
  assert.deepEqual(sample({ ...custom, jumpMs: 200 }, 8), typing);
  assert.ok(sample({ ...custom, leadingMs: 8 }, 60, 16)[1] > sample({ ...custom, leadingMs: 32 }, 60, 16)[1]);
  assert.deepEqual(sample({ ...custom, stretch: Infinity, jumpMs: 300, leadingMs: 8.5 }), jump);
  assert.deepEqual(sample({ ...custom, typingMs: "90" }, 8), typing);
  assert.deepEqual(sample({ preset: "constructor" }), jump);
});

test("the response slider changes the first visible leading edge of a long click", () => {
  const paint = leadingMs => {
    const frame = createFrame();
    frame.settings({ preset: "custom", leadingMs });
    frame.send(10);
    frame.send(310);
    return frame.paths[0].map(([x]) => x);
  };
  const fast = paint(8);
  const slow = paint(32);
  assert.equal(fast[0], slow[0]);
  assert.ok(fast[1] > slow[1] + 60);
});
// #endregion

// #region Live updates
test("an existing pane keeps the saved color and picks up new motion on its next move", () => {
  const frame = createFrame();
  const old = { trail: "#1234ab" };
  frame.settings(old);
  frame.send(10);
  frame.send(70);
  frame.tick(55);
  assert.equal(frame.ctx.fillStyle, "#1234AB");
  assert.deepEqual(frame.paths[0].map(([x]) => x), sample(defaults));
  assert.equal(frame.tick(2000), false);
  frame.settings({ ...old, preset: "intense" });
  assert.equal(frame.pending, false);
  frame.send(130);
  frame.tick(55);
  assert.equal(frame.ctx.fillStyle, "#1234AB");
  const intense = sample({ preset: "intense" });
  frame.paths[0].forEach(([x], i) => assert.ok(Math.abs(x - 60 - intense[i]) < 1e-6));
});

test("Apply recolors a running jump, preserves zero and disables glow without stopping the trail", () => {
  const frame = createFrame();
  frame.send(10);
  frame.send(70);
  const original = frame.ctx.shadowBlur;
  assert.ok(original > 0);
  const color = { trail: "#12ab34", glow: 0.25 };
  assert.equal(frame.settings(color), true);
  assert.equal(frame.ctx.fillStyle, "#12AB34");
  assert.equal(frame.ctx.shadowBlur, original / 2);
  assert.equal(frame.settings({ ...color, glowEnabled: false }), true);
  assert.equal(frame.ctx.shadowBlur, 0);
  assert.equal(frame.ctx.shadowColor, "transparent");
  frame.settings({ ...color, glow: 0 });
  assert.equal(frame.ctx.shadowBlur, 0);
  frame.settings({ glow: -1, trail: "invalid" });
  assert.equal(frame.ctx.fillStyle, "#FFC0CB");
  assert.equal(frame.ctx.shadowBlur, original);
  assert.equal(frame.tick(1000), false);
  assert.equal(frame.settings({ ...color, preset: "intense" }), false);
  assert.equal(frame.pending, false);
});

test("a vertical trail has a stronger rim at full glow and keeps the selected ink", () => {
  const frame = createFrame();
  const color = { trail: "#3b0aff" };
  frame.settings({ ...color, glow: 0.25 });
  frame.send(40, 20);
  assert.equal(frame.send(40, 260), true);
  const faint = frame.strokes[0];
  const shape = frame.paths[0];
  frame.settings({ ...color, glow: 1 });
  const bright = frame.strokes[0];
  assert.ok(bright.alpha > faint.alpha && bright.width > faint.width && bright.blur > faint.blur);
  assert.equal(frame.ctx.fillStyle, "#3B0AFF");
  assert.equal(frame.ctx.fillAlpha, 1);
  assert.deepEqual(frame.paths[0], shape);
  frame.theme({}, false);
  assert.notEqual(frame.strokes[0].color, bright.color);
  assert.equal(frame.ctx.fillStyle, "#3B0AFF");
  for (const off of [{ glowEnabled: false, glow: 1 }, { glow: 0 }]) {
    frame.settings({ ...color, ...off });
    assert.equal(frame.strokes.length, 0);
    assert.equal(frame.ctx.shadowBlur, 0);
    assert.deepEqual(frame.paths[0], shape);
  }
  frame.settings({ ...color, glow: 1 });
  assert.equal(frame.tick(1000), false);
  assert.equal(frame.strokes.length, 0);
});

test("a preset or custom edit takes effect without a color change in the same pane", () => {
  const frame = createFrame();
  const color = { trail: "#3b0aff" };
  const long = { preset: "custom", stretch: 2.4, jumpMs: 200, typingMs: 100, leadingMs: 8 };
  frame.settings(color);
  frame.send(10);
  let x = 10;
  for (const values of [{ preset: "light" }, { preset: "intense" }, long, { ...long, jumpMs: 80 }]) {
    frame.settings({ ...color, ...values }, false);
    frame.send(x + 60);
    frame.tick(55);
    const expected = sample(values);
    frame.paths[0].forEach(([px], i) => assert.ok(Math.abs(px - (x - 10) - expected[i]) < 0.01));
    assert.equal(frame.ctx.fillStyle, "#3B0AFF");
    assert.equal(frame.tick(2000), false);
    x += 60;
  }
});
// #endregion
