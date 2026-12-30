import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createFrame } from "./frame.mjs";

const read = (file) => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
const { properties } = read("settings.schema.json");
const modes = properties.mode.enum.slice(1);

test("the 11 modes, translation catalogs, runtime ranges and second-level controls agree", () => {
  const frame = createFrame();
  assert.equal(properties.mode.default, "classic");
  assert.deepEqual(modes, ["ribbon", "focus", "flow", "inkbrush", "comet", "bounce", "guide", "knife", "orb", "sword"]);
  assert.deepEqual(Object.keys(frame.inspect("EFFECTS")), modes);
  for (const key of ["preset", "trail", "glowEnabled"]) {
    assert.deepEqual(properties[key].when, { key: "mode", equals: "classic" });
  }
  const zh = read("locales/zh.json");
  for (const property of Object.values(properties)) {
    if (!property.enum) { continue; }
    assert.deepEqual(
      property.enumOptions.map((o) => o.value),
      property.enum,
    );
    for (const option of property.enumOptions) { assert.ok(zh[option.label], option.label); }
  }
  const controls = frame.inspect("MODE_CONTROLS");
  assert.deepEqual(Object.keys(controls), ["flow", "knife", "orb", "sword"]);
  for (const [mode, params] of Object.entries(controls)) {
    const defaults = frame.inspect('effectSettings({mode:"' + mode + '"}).settings');
    for (const [name, spec] of Object.entries(params)) {
      const key = mode + name[0].toUpperCase() + name.slice(1);
      const field = properties[key];
      assert.equal(defaults[name], field.default, key);
      assert.deepEqual([...spec], field.enum ?? [field.default, field.minimum, field.maximum, field.step], key);
      const when =
        key === "flowSoftness" ? { key: "flowStyle", in: ["softflow", "silk", "mist"] } : { key: "mode", equals: mode };
      assert.deepEqual(field.when, when, key);
    }
  }
  assert.equal(frame.inspect('effectSettings({mode:"__proto__"}).mode'), "classic");
  assert.equal(frame.inspect('effectSettings({mode:"knife",knifeCount:2.5}).settings.count'), 1);
  assert.equal(frame.inspect('effectSettings({mode:"sword",swordFade:401}).settings.fade'), 240);
  assert.equal(frame.inspect('effectSettings({mode:"flow",flowStyle:"constructor"}).settings.style'), "original");
});

test("every mode draws a jump, restores the canvas, and stops both clocks at rest", () => {
  for (const mode of modes) {
    for (const dark of [true, false]) {
      const f = createFrame(1.25);
      f.settings({ mode });
      f.theme({}, dark);
      assert.equal(f.send(60, 20), false, mode);
      assert.equal(f.send(526, 228), true, mode);
      assert.equal(f.tick(65, true), true, mode);
      assert.ok(f.shapes.length > 2, mode);
      assert.equal(f.stackDepth, 0, mode);
      assert.equal(f.tick(2200), false, mode);
      assert.equal(f.pending, false, mode);
      assert.equal(f.shapes.length, 0, mode);
      assert.equal(f.send(526, 228), false, mode);
    }
  }
});

test("changing modes cancels live paint, preserves the origin, and never replays a stale entry", () => {
  const f = createFrame();
  f.send(30, 80);
  f.send(350, 160);
  assert.equal(f.settings({ mode: "knife" }), false);
  assert.equal(f.pending, false);
  assert.equal(f.send(450, 260), true);
  f.settings({ mode: "sword" }, false);
  assert.equal(f.send(280, 70), true);
  assert.equal(f.settings({ mode: "sword", swordLaunch: "burst" }), false);
  assert.equal(f.send(120, 50), true);
  assert.equal(f.settings({ mode: "classic", trail: "#8111a0" }), false);
  assert.equal(f.send(250, 100), true);
  assert.equal(f.ctx.fillStyle, "#8111A0");
  assert.equal(f.paths[0].length, 4);
  assert.equal(f.tick(2000), false);
  f.settings({ mode: "orb" });
  assert.equal(
    f.send(0, 0, 20, { carets: [{ x: 200, y: 240, width: 2, height: 20, primary: true, fromX: 0, fromY: 40 }] }),
    true,
  );
  f.tick(170);
  f.theme({}, false);
  assert.equal(f.tick(250), false);
  assert.equal(f.pending, false);
});

test("new effects clear on scroll, blur, reflow, selection, IME and reduced motion", () => {
  for (const mode of modes) {
    const f = createFrame();
    f.settings({ mode });
    for (const change of [
      { scrollLeft: 10 },
      { scrollTop: 15 },
      { focused: false },
      { width: 401 },
      { carets: [] },
      { composing: true, carets: [] },
    ]) {
      f.send(40, 40);
      // Let a returning ball actually leave its previous destination.
      if (f.pending) { f.tick(24); }
      assert.equal(f.send(331, 122), true, mode);
      f.tick(44);
      assert.equal(f.send(331, 122, 20, change), false, mode);
      assert.equal(f.pending, false, mode);
      assert.equal(f.shapes.length, 0, mode);
      assert.equal(f.send(331, 122), false, mode);
    }
    f.send(100, 30);
    assert.equal(f.theme({ "--openidea-reduce-motion": "1" }), false);
    assert.equal(f.pending, false);
    assert.equal(f.send(680, 200), false);
    assert.equal(f.theme({}), false);
  }
});

test("one active effect paints all carets including stationary ones and leaves another pane alone", () => {
  const f = createFrame(),
    split = createFrame();
  f.settings({ mode: "ribbon" });
  split.settings({ mode: "focus" });
  const carets = [true, false].map((primary, i) => ({ x: 110, y: 50 + i * 32, width: 2, height: 21, primary }));
  f.send(0, 0, 21, { carets });
  split.send(10);
  const moved = [{ ...carets[0], x: 304 }, carets[1]];
  assert.equal(f.send(0, 0, 21, { carets: moved }), true);
  assert.deepEqual(
    f.fills.map((r) => [r.x, r.y]),
    [
      [304, 50],
      [110, 82],
    ],
  );
  assert.equal(split.pending, false);
  assert.equal(split.send(22), false);
  assert.equal(split.send(502, 240), true);
  assert.equal(f.tick(600), false);
  assert.equal(split.pending, true);
  assert.equal(split.tick(500), false);
});

test("Guide refreshes just one row, retains adjacent rows through bursts and ignores typing", () => {
  const f = createFrame();
  f.settings({ mode: "guide" });
  const marks = () => f.fills.filter((r) => r.height === 22);
  f.send(50, 0);
  assert.equal(f.send(60, 0), false);
  assert.equal(f.send(60, 20), true);
  f.tick(200);
  const opacity = marks()[0].alpha;
  assert.ok(opacity > 0 && opacity < 1);
  f.send(60, 40);
  for (let i = 0; i < 90; i++) { f.send(i % 2 ? 160 : 80, 40); }
  assert.deepEqual(
    marks().map((r) => r.alpha),
    [1, opacity],
  );
  f.tick(169);
  assert.equal(marks().length, 2);
  f.tick(1);
  assert.equal(marks().length, 1);
  f.send(168, 40);
  assert.equal(marks().length, 1);
  assert.equal(f.tick(200), false);
  assert.equal(f.send(168, 40), false);
  assert.equal(f.send(176, 40), false);
  f.send(0, 0, 20, { carets: [{ x: 180, y: 40, height: 20, width: 2, primary: true, fromX: 176, fromY: 40 }] });
  assert.equal(marks().length, 1);
  f.tick(220);
  f.theme({}, false);
  assert.equal(f.tick(150), false);
});

test("each Flow style follows an abrupt turn, and hidden controls leave original Flow unchanged", () => {
  const paths = [];
  for (const flowStyle of ["original", "softflow", "silk", "mist", "invalid"]) {
    const f = createFrame();
    f.settings({ mode: "flow", flowStyle, flowSoftness: flowStyle === "invalid" ? 0 : 70 });
    f.send(60, 44);
    f.send(322, 44);
    f.tick(65);
    f.send(322, 241);
    f.tick(48);
    assert.ok(f.shapes.length > 8);
    paths.push(JSON.stringify(f.shapes));
    assert.equal(f.tick(700), false);
  }
  assert.equal(new Set(paths).size, 4);
  assert.equal(paths[0], paths[4]);
});

test("large selections keep every caret visible but animate only the primary one", () => {
  const f = createFrame();
  f.settings({ mode: "guide" });
  const send = (x) =>
    f.send(0, 0, 20, {
      carets: Array.from({ length: 17 }, (_, i) => ({ x, y: i * 20, width: 2, height: 20, primary: i === 9 })),
    });
  assert.equal(send(30), false);
  assert.equal(send(480), true);
  assert.equal(f.fills.filter((r) => r.height === 22).length, 1);
  // At age zero the marker itself also paints a full-height accent on the primary row.
  const rows = f.fills.filter((r) => r.width === 2 && r.height === 20 && r.x === 480).map((r) => r.y);
  assert.deepEqual([...new Set(rows)].sort((a, b) => a - b), Array.from({ length: 17 }, (_, i) => i * 20));
  assert.equal(f.tick(370), false);
  assert.equal(f.pending, false);
});

test("a pane too small for a Sword route leaves native painting in charge", () => {
  const f = createFrame();
  f.settings({ mode: "sword", swordSize: 44 });
  const pane = { width: 120, height: 22 };
  assert.equal(f.send(4, 0, 20, pane), false);
  assert.equal(f.send(112, 0, 20, pane), false);
  assert.equal(f.pending, false);
  assert.equal(f.shapes.length, 0);
  assert.equal(f.send(50, 160), false);
  assert.equal(f.send(452, 245), true);
});
