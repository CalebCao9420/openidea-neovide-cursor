import assert from "node:assert/strict";
import test from "node:test";
import { createFrame } from "./frame.mjs";

// Measure the painted strip along the movement direction, including steep diagonals.
function coverage(points, dx, dy) {
  const projection = points.map(([x, y]) => (x * dx + y * dy) / (dx * dx + dy * dy));
  return Math.max(...projection) - Math.min(...projection);
}

test("distant clicks span the screen on first paint and survive a delayed first refresh", () => {
  const frame = createFrame();
  let x = 40;
  let y = 10;
  frame.send(x, y);
  for (const [nextX, nextY] of [[40, 360], [760, 10], [710, 370], [20, 20], [720, 370]]) {
    assert.equal(frame.send(nextX, nextY), true);
    assert.ok(coverage(frame.paths[0], nextX - x, nextY - y) > 0.75);
    assert.equal(frame.tick(180, true), true);
    assert.ok(coverage(frame.paths[0], nextX - x, nextY - y) > 0.7);
    assert.equal(frame.tick(1000), false);
    assert.equal(frame.pending, false);
    x = nextX;
    y = nextY;
  }
});

test("entering and leaving a function keeps the jump when the bottom breadcrumbs resize the pane", () => {
  const frame = createFrame();
  frame.send(40, 120, 20, { height: 692 });
  for (const [x, y, height] of [[460, 370, 668], [40, 120, 692]]) {
    assert.equal(frame.send(x, y, 20, { height }), true);
    assert.ok(coverage(frame.paths[0], 420, 250) > 0.75);
    assert.equal(frame.canvas.height, height * 2);
    assert.equal(frame.tick(1000), false);
    assert.equal(frame.pending, false);
  }
});

test("a height update arriving after the click preserves motion without starting a new jump", () => {
  const frame = createFrame();
  frame.send(30, 40);
  assert.equal(frame.send(30, 40, 20, { height: 360 }), false);
  assert.equal(frame.pending, false);
  assert.equal(frame.send(500, 220, 20, { height: 360 }), true);
  frame.tick(16);
  const moving = frame.paths[0];
  assert.equal(frame.send(500, 220, 20, { height: 400 }), true);
  assert.deepEqual(frame.paths[0], moving);
  assert.equal(frame.canvas.height, 800);
  assert.equal(frame.tick(1000), false);
});

test("a clipped origin, reflow or scroll during a height change cannot seed a stale jump", () => {
  for (const change of [{ height: 365 }, { width: 740 }, { scrollLeft: 20 }, { scrollTop: 20 }]) {
    const frame = createFrame();
    frame.send(20, 360);
    const viewport = { height: 390, ...change };
    assert.equal(frame.send(220, 40, 20, viewport), false);
    assert.equal(frame.pending, false);
    assert.deepEqual(frame.paths, []);
    assert.equal(frame.send(240, 40, 20, viewport), true);
  }
});

test("a click after a settled selection starts at its supplied head once", () => {
  const frame = createFrame();
  frame.send(20, 40);
  frame.send(80, 220, 20, { dragging: true });
  assert.equal(frame.send(0, 0, 20, { carets: [] }), false);
  const carets = [{ x: 80, y: 60, width: 2, height: 20, primary: true, fromX: 80, fromY: 220 }];
  assert.equal(frame.send(0, 0, 20, { carets }), true);
  assert.ok(coverage(frame.paths[0], 0, -160) > 0.75);
  assert.equal(frame.tick(1000), false);
  assert.equal(frame.theme({}), false);
  assert.equal(frame.pending, false);
});

test("the first click from another split enters through the supplied edge exactly once", () => {
  const frame = createFrame();
  for (const [fromX, fromY] of [[0, 110], [798, 110], [360, 0], [360, 380]]) {
    frame.send(10, 10, 20, { focused: false, carets: [] });
    const carets = [{ x: 360, y: 110, width: 2, height: 20, primary: true, fromX, fromY }];
    assert.equal(frame.send(0, 0, 20, { carets }), true);
    assert.ok(coverage(frame.paths[0], 360 - fromX, 110 - fromY) > 0.75);
    assert.equal(frame.tick(1000), false);
    assert.equal(frame.theme({ "--openidea-plugin-color-trail": "#55FF77" }), false);
    assert.equal(frame.pending, false);
  }
});

test("a split entry is never replayed after a motion preference change or a suspended window", () => {
  const frame = createFrame();
  const carets = [{ x: 630, y: 350, width: 2, height: 20, primary: true, fromX: 0, fromY: 10 }];
  frame.theme({ "--openidea-reduce-motion": "1" });
  assert.equal(frame.send(0, 0, 20, { carets }), false);
  assert.equal(frame.theme({}), false);
  assert.equal(frame.send(20, 10), true);
  assert.equal(frame.tick(1000, true), false);
  assert.deepEqual(frame.paths, []);
});
