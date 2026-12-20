import assert from "node:assert/strict";
import test from "node:test";
import { createFrame } from "./frame.mjs";

test("isolated jumps paint a full-height trail before the next frame, even after idle", () => {
  const frame = createFrame();
  assert.equal(frame.send(10), false);
  for (const x of [310, 10, 310, 10]) {
    assert.equal(frame.send(x), true);
    const points = frame.paths[0];
    assert.deepEqual(points.map(([, y]) => y), [0, 0, 20, 20]);
    assert.ok(points[1][0] - points[0][0] > 100);
    assert.equal(frame.tick(16), true);
    assert.equal(frame.tick(1000), false);
    assert.equal(frame.pending, false);
  }
});

test("changes in glyph height do not suppress a move, and a late frame can settle", () => {
  const frame = createFrame();
  frame.send(5, 0, 20);
  assert.equal(frame.send(270, 40, 21.5), true);
  assert.equal(frame.tick(50, true), true);
  assert.equal(frame.tick(1000, true), false);
  assert.equal(frame.pending, false);
  assert.equal(frame.send(270, 20, 19), true);
});

test("typing retains the effect, and scrolling, a finished selection and blur clear it", () => {
  for (const options of [{ scrollTop: 7 }, { carets: [] }, { focused: false }]) {
    const frame = createFrame();
    frame.send(10);
    assert.equal(frame.send(18), true);
    frame.tick(16);
    assert.equal(frame.send(26), true);
    assert.equal(frame.send(26, 0, 20, options), false);
    assert.equal(frame.pending, false);
    assert.deepEqual(frame.paths, []);
    assert.equal(frame.send(30), false);
    assert.equal(frame.send(60), true);
  }
});

test("color changes apply in place, invalid values fall back, reduced motion releases the layer", () => {
  const frame = createFrame();
  frame.send(8);
  frame.send(250);
  assert.equal(frame.ctx.fillStyle, "#FFC0CB");
  assert.equal(frame.theme({ "--openidea-plugin-color-trail": "#12cd34" }), true);
  assert.equal(frame.ctx.fillStyle, "#12CD34");
  assert.equal(frame.ctx.shadowColor, "#12CD34");
  frame.theme({ "--openidea-plugin-color-trail": "invalid" });
  assert.equal(frame.ctx.fillStyle, "#FFC0CB");
  assert.equal(frame.theme({ "--openidea-reduce-motion": "1" }), false);
  assert.equal(frame.pending, false);
});
