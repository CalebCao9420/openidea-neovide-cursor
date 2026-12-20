import assert from "node:assert/strict";
import test from "node:test";
import { createFrame } from "./frame.mjs";

const preedit = { composing: true, carets: [] };

test("a held selection follows the moving head in either direction and releases on mouseup", () => {
  const frame = createFrame();
  frame.send(10, 20);
  for (const [x, y] of [[70, 60], [90, 100], [10, 0]]) {
    assert.equal(frame.send(x, y, 20, { dragging: true }), true);
    assert.equal(frame.paths.length, 1);
    frame.tick(16);
  }
  assert.equal(frame.send(0, 0, 20, { dragging: false, carets: [] }), false);
  assert.deepEqual(frame.paths, []);
  assert.equal(frame.pending, false);
  assert.equal(frame.send(200), false);
});

test("a rectangle keeps the primary trail across row changes and reversal through its anchor", () => {
  const frame = createFrame();
  frame.send(10, 40);
  function drag(rows, head) {
    const carets = rows.map(y => ({ x: 10, y, width: 2, height: 20, primary: y === head }));
    assert.equal(frame.send(0, 0, 20, { dragging: true, carets }), true);
    assert.equal(frame.paths.length, rows.length);
    const active = frame.paths[rows.indexOf(head)];
    assert.ok(active.some(([, y], i) => Math.abs(y - head - (i < 2 ? 0 : 20)) > 1));
    assert.equal(frame.tick(1000), false);
  }
  drag([40, 60, 80], 80);
  drag([40, 60], 60);
  drag([20, 40], 20);
  drag([0, 20, 40], 0);
  drag([40], 40);
  // Creating ordinary multi-carets must not borrow a previous primary's position.
  const carets = [20, 80].map(y => ({ x: 70, y, width: 2, height: 20, primary: y === 80 }));
  assert.equal(frame.send(0, 0, 20, { carets }), false);
});

test("IME preedit stays native and commit stretches once from the original caret", () => {
  const frame = createFrame();
  frame.send(10);
  assert.equal(frame.send(18), true);
  for (let i = 0; i < 3; i++) {
    assert.equal(frame.send(0, 0, 20, preedit), false);
    assert.deepEqual(frame.paths, []);
    assert.equal(frame.pending, false);
  }
  assert.equal(frame.send(58, 0, 22), true);
  assert.deepEqual(frame.paths[0].map(([, y]) => y), [0, 0, 22, 22]);
  assert.ok(frame.paths[0][0][0] < 30);
  assert.equal(frame.tick(1000), false);
  assert.equal(frame.send(58, 0, 22), false);
  // The next composition begins at rest, without a pending animation.
  assert.equal(frame.send(0, 0, 20, preedit), false);
  assert.equal(frame.send(78, 0, 22), true);
});

test("cancelling composition or changing context cannot replay an old trail", () => {
  const frame = createFrame();
  frame.send(10);
  frame.send(240);
  frame.send(0, 0, 20, preedit);
  assert.equal(frame.send(240), false);
  assert.equal(frame.pending, false);
  for (const change of [{ focused: false }, { scrollTop: 8 }, { width: 500 }]) {
    frame.send(10);
    frame.send(0, 0, 20, preedit);
    frame.send(0, 0, 20, { ...preedit, ...change });
    assert.equal(frame.send(80), false);
    assert.equal(frame.send(100), true);
  }
});
