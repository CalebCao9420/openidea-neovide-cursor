import assert from "node:assert/strict";
import test from "node:test";
import { createFrame } from "./frame.mjs";

// Control time and seeds while exercising the same entry points as the pane.
function sequence(mode, values = {}) {
  const f = createFrame();
  f.inspect("Math.random = () => 0.3816975");
  const settings = f.inspect("effectSettings(" + JSON.stringify({ mode, ...values }) + ")");
  const track = f.inspect("new EffectTrack({x:80,y:80,width:2,height:20,primary:true})");
  const move = (x, y, at) => {
    track.move({ x, y, width: 2, height: 20, primary: true }, at, false, settings, { width: 800, height: 400 }, false);
    return track.env;
  };
  return move;
}

test("Knife splits exactly eight blades into distinct waves and only the last tail shakes", () => {
  const move = sequence("knife", { knifeCount: 8 });
  const a = move(360, 184, 0);
  const { volley } = a.b;
  assert.equal(volley.knives.length, 8);
  assert.equal(volley.curve, 99);
  assert.ok(volley.waves.length >= 2 && volley.waves.length <= 4);
  assert.equal(
    volley.waves.reduce((n, w) => n + w.count, 0),
    8,
  );
  assert.ok(volley.launches.at(-1) > volley.launches[0]);
  assert.ok(volley.knives.every((k) => k.distance + k.length <= 152));
  assert.equal(a.batches[0].flexFrom, 7);
  const b = move(480, 210, 60);
  assert.equal(b.batches.length, 2);
  assert.equal(b.batches[0].timing, volley);
  assert.equal(b.batches[0].flexFrom, 8);
  assert.equal(b.batches[1].flexFrom, 7);
  const slower = sequence("knife", { knifeSpeed: 0.5 })(360, 184, 0).b.volley;
  assert.equal(slower.count, 1);
  assert.equal(slower.fly, 2 * volley.fly);
});

test("typing leaves separate Knife, Light Orb and Sword cues with no timer after release", () => {
  for (const mode of ["knife", "orb", "sword"]) {
    const move = sequence(mode);
    const f = createFrame();
    f.settings({ mode });
    f.send(80, 80);
    for (let i = 1; i <= 4; i++) {
      const env = move(80 + i * 9, 80, (i - 1) * 63);
      assert.equal(env.b.beat, "type");
      assert.equal(env.moves.length, i + 1);
      if (mode === "knife") { assert.equal(env.batches.length, i); }
      if (mode === "sword") { assert.ok(env.b.summon); }
      f.send(80 + i * 9, 80);
      assert.equal(f.tick(63), true);
      assert.ok(f.shapes.length > 2);
      assert.equal(f.stackDepth, 0);
    }
    assert.equal(f.tick(2500), false);
    assert.equal(f.pending, false);
  }
});

test("Light Orb starts at the previous caret, reverses on demand and keeps independent fades", () => {
  const move = sequence("orb");
  const first = move(538, 186, 0);
  assert.equal(first.b.cast.origin.x, 81);
  assert.equal(first.b.cast.target.x, 539);
  assert.equal(first.b.timing.start, 80);
  assert.equal(first.b.timing.fade, 200);
  const next = move(545, 186, 128);
  assert.equal(next.moves[1], first.b);
  assert.equal(next.b.cast.origin.x, 539);
  assert.equal(next.b.cast.close, true);
  assert.equal(first.b.duration, 412);
  const reverse = sequence("orb", { orbAim: "start", orbFade: 1000, orbStart: 20 })(538, 186, 0).b;
  assert.equal(reverse.cast.origin.x, 539);
  assert.equal(reverse.cast.target.x, 81);
  assert.equal(reverse.duration, 1152);
});

test("Sword preserves each launch, reserves distinct docks and respects hover, speed and fade", () => {
  for (const launch of ["draw", "sweep", "burst"]) {
    const move = sequence("sword", { swordLaunch: launch, swordHover: 220, swordFade: 400, swordSpeed: 2 });
    const first = move(385, 200, 0).b;
    const r = first.summon.route;
    assert.equal(r.launch, launch);
    assert.equal(r.timing.turn - r.timing.dock, 220);
    assert.equal(r.timing.hit - r.timing.dive, 18);
    assert.equal(r.timing.end - r.timing.hit, 400);
    assert.ok(Math.hypot(first.x - r.apex.x, first.y - r.apex.y) <= 152);
    const next = move(405, 200, 22);
    assert.equal(next.moves[1].summon.route, r);
    const other = next.b.summon.route;
    assert.ok(Math.hypot(other.dock.x - r.dock.x, other.dock.y - r.dock.y) >= 0.62 * (r.size + other.size) + 2);
    assert.ok(next.b.summon.wait <= 240);
  }
});

test("repeated casts have bounded history, including at their largest size and longest fade", () => {
  for (const mode of ["knife", "orb", "sword"]) {
    const move = sequence(mode, { swordHover: 1000, swordFade: 400, swordSize: 44, orbFade: 1000, knifeCount: 8 });
    for (let i = 0; i < 80; i++) {
      const env = move(i % 2 ? 448 : 380, 182, i * 32);
      assert.ok(env.moves.length <= 33);
      assert.ok(env.until <= i * 32 + 2100);
    }
  }
});

test("Bounce redirects mid-air without jumping to the previous target or losing rotation", () => {
  const move = sequence("bounce");
  const first = move(470, 285, 0).b.flight;
  const mid = first.at(67);
  const next = move(190, 180, 67).b.flight;
  assert.equal(next.a.x, mid.x);
  assert.equal(next.a.y, mid.y);
  assert.equal(next.angle, mid.angle);
  assert.equal(next.at(next.life).alpha, 0);
});
