"use strict";

const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const mix = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

const spanOf = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
function easeStep(x) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}

function circle(ctx, x, y, r, color, alpha) {
  if (r <= 0 || alpha <= 0) { return; }
  ctx.globalAlpha = clamp(alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI * 2);
  ctx.fill();
}

function gradient(ctx, a, b, colors) {
  const ink = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  colors.forEach((color, index) => ink.addColorStop(index / (colors.length - 1), color));
  return ink;
}

// Paired edges along a centreline keep thickness independent of the travel direction.
function strokeBand(ctx, points, ink, alpha, edgeA = -1, edgeB = 1) {
  ctx.beginPath();
  for (const p of points) { ctx.lineTo(p.x + p.nx * p.radius * edgeA, p.y + p.ny * p.radius * edgeA); }
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    ctx.lineTo(p.x + p.nx * p.radius * edgeB, p.y + p.ny * p.radius * edgeB);
  }
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.globalAlpha = clamp(alpha);
  ctx.fill();
}

// Give each move a stable sequence of random numbers for its entire lifetime.

function cueRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Integration of a rising speed curve. The slider changes the distribution
// of speed along the path without changing when a wave lands.
const LAUNCH_RATE = 0.12;
const launchPower = (strength) => 1.25 + 0.025 * strength;
function launchProgress(u, strength) {
  if (u <= 0 || u >= 1) { return clamp(u); }
  return mix(u ** launchPower(strength), u, LAUNCH_RATE);
}

function smoothStroke(ctx, pts, width, color, alpha) {
  if (pts.length < 2 || width < 0.04 || alpha <= 0) { return; }
  ctx.globalAlpha = clamp(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i],
      q = pts[i + 1];
    ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  ctx.lineTo(pts.at(-1).x, pts.at(-1).y);
  ctx.stroke();
}

function tintAlong(ctx, points, colors) {
  const from = points[0],
    to = points.at(-1);
  // A complete U-turn can put the tip back on the origin.
  if (spanOf(from, to) < 8) { return colors[Math.floor(colors.length / 2)]; }
  return gradient(ctx, from, to, colors);
}

function tapHalo(ctx, x, y, rx, ry, color, alpha) {
  if (rx <= 0 || ry <= 0 || alpha <= 0) { return; }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const ink = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  ink.addColorStop(0, color);
  ink.addColorStop(0.4, color + "74");
  ink.addColorStop(1, color + "00");
  ctx.fillStyle = ink;
  ctx.globalAlpha *= clamp(alpha);
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function tapOval(ctx, x, y, rx, ry, color, alpha = 1, angle = 0) {
  if (rx <= 0 || ry <= 0 || alpha <= 0) { return; }
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha *= clamp(alpha);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, PI * 2);
  ctx.fill();
  ctx.restore();
}
