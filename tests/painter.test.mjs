import assert from "node:assert/strict";
import test from "node:test";
import { createFrame } from "./frame.mjs";

function checkClear(frame, points, width, height, margin) {
  const { x, y, width: w, height: h } = frame.clears.at(-1);
  const { width: pixels, height: rows } = frame.canvas;
  assert.ok([x, y, w, h].every(Number.isInteger));
  assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= pixels && y + h <= rows);
  for (const [px, py] of points) {
    assert.ok(x <= Math.max(0, px * pixels / width - margin));
    assert.ok(y <= Math.max(0, py * rows / height - margin));
    assert.ok(x + w >= Math.min(pixels, px * pixels / width + margin));
    assert.ok(y + h >= Math.min(rows, py * rows / height + margin));
  }
}

test("a short move clears only the old trail, including its original glow after a settings change", () => {
  const frame = createFrame();
  frame.settings({ glow: 1 });
  frame.send(400, 200);
  assert.ok(frame.send(408, 200));
  const points = frame.paths.flat();
  assert.equal(frame.clears.length, 0);
  frame.settings({ glowEnabled: false });
  checkClear(frame, points, 800, 400, 40);
  const glow = frame.clears[0];
  assert.ok(glow.width * glow.height < frame.canvas.width * frame.canvas.height / 10);
  frame.send(418, 200);
  const plain = frame.clears[1];
  assert.ok(plain.width < glow.width && plain.height < glow.height);
});

test("reversals and settling clear the previous deformed corners at fractional and capped scales", () => {
  for (const [ratio, width, height] of [[1, 803, 405], [1.25, 803, 405], [3, 2801, 1803]]) {
    const frame = createFrame(ratio);
    const move = (x, y) => frame.send(x, y, 19.5, { width, height });
    move(0, 0);
    assert.ok(move(width - 2, height - 20));
    const outbound = frame.paths.flat();
    assert.ok(move(18, 15));
    checkClear(frame, outbound, width, height, 2);
    const returning = frame.paths.flat();
    assert.equal(frame.tick(1000), false);
    checkClear(frame, returning, width, height, 2);
    assert.equal(frame.clears.length, 2);
    assert.equal(frame.pending, false);
  }
});

test("all drawn carets are erased together, including stationary rows and clipped split entries", () => {
  const frame = createFrame();
  const carets = Array.from({ length: 34 }, (_, i) => ({
    x: 240, y: i * 11, height: 11, width: 2, primary: i === 0,
  }));
  frame.send(0, 0, 11, { carets });
  const next = [{ ...carets[0], x: 320, fromX: 0, fromY: 0 }, ...carets.slice(1)];
  assert.ok(frame.send(0, 0, 11, { carets: next }));
  const points = frame.paths.flat();
  assert.equal(points.length, carets.length * 4);
  assert.equal(frame.strokes.length, 0);
  assert.equal(frame.send(0, 0, 11, { composing: true }), false);
  checkClear(frame, points, 800, 400, 1);
  assert.ok(frame.clears[0].width < frame.canvas.width / 2);
  frame.send(0, 0, 11, { focused: false });
  assert.equal(frame.clears.length, 1);
});
