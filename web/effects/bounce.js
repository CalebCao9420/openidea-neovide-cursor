"use strict";

const BOUNCE_EFFECT = (() => {
  // Sample an interrupted flight once, then launch the next parabola
  // from the ball's actual position, preserving its rotation.
  function start(env) {
    const { a, b, h, w, height } = env;
    const radius = clamp(h * 0.69, 8.2, 15);
    const safe = (p) => ({
      x: clamp(p.x, radius + 0.5, w - radius - 0.5),
      y: clamp(p.y, radius + 0.5, height - radius - 0.5),
    });
    const live = a.flight?.at(b.at - a.at);
    const origin = safe(live ?? a),
      target = safe(b);
    const d = spanOf(origin, target);
    if (d < 0.1) { return 0; }
    // Bound the paint to the actual path and release the previous flight.
    env.moves[0] = origin;
    b.flight = parabolicLeg(
      {
        a: origin,
        b: target,
        d,
        strength: easeStep(d / (h * 6)),
        tiny: d < h * 1.15,
        angle: live?.angle ?? 0,
      },
      h,
      radius,
    );
    return b.flight.life;
  }

  // At y = top + (a - k t)^2 gravity is constant. Rebounds lose speed
  // at each collision and use that same gravity for both height and duration.
  function parabolicLeg(base, h, radius) {
    const { a, b, d, strength, tiny, angle } = base;
    const room = Math.max(0, Math.min(a.y, b.y) - radius - 1);
    const rise = Math.min(room, h * 3.6, d * 0.27 + Math.min(4, d * 0.28));
    const top = Math.min(a.y, b.y) - rise;
    const ascent = Math.sqrt(a.y - top),
      descent = Math.sqrt(b.y - top);
    const travel = tiny ? 52 : clamp(52 + 5.95 * Math.sqrt(d) + 2.55 * (ascent + descent), 76, 204);
    const k = Math.max(0.045, (ascent + descent) / travel);
    const rebound = Math.min(descent * 0.46, Math.sqrt(h * 1.45), k * (tiny ? 17 : 63));
    const first = (rebound * 2) / k,
      second = first * 0.48;
    const contacts = [travel, travel + first, travel + first + second];
    const life = contacts[2] + (tiny ? 37 : 98);
    const sign = b.x < a.x ? -1 : 1;
    const at = (ms) => {
      const u = clamp(ms / travel);
      const x = mix(a.x, b.x, u);
      let y = top + (ascent - (ascent + descent) * u) ** 2;
      let clearance = Math.max(0, mix(a.y, b.y, u) - y);
      if (ms >= travel) {
        const dt = ms - travel;
        if (dt < first) {
          clearance = k * k * dt * (first - dt);
        } else if (dt < first + second) {
          clearance = k * k * (dt - first) * (first + second - dt);
        } else {
          clearance = 0;
        }
        y = b.y - clearance;
      }
      const squash = contacts.reduce(
        (amount, hit, n) =>
          Math.max(amount, (0.13 + strength * 0.17) * 0.57 ** n * Math.exp(-(((ms - hit) / (tiny ? 6 : 12)) ** 2))),
        0,
      );
      const fade = 1 - easeStep((ms - contacts[2]) / (life - contacts[2]));
      const roll = angle + sign * (u * Math.min(7.2, d / (radius * 4)) + 0.56 * easeStep((ms - travel) / 135));
      return {
        x,
        y,
        alpha: fade,
        scale: (0.59 + 0.41 * strength) * (0.4 + 0.6 * fade),
        squash,
        clearance,
        angle: roll,
      };
    };
    return { ...base, travel, contacts, life, at };
  }

  function ellipse(ctx, x, y, rx, ry, fill, alpha) {
    if (rx <= 0 || ry <= 0 || alpha <= 0) { return; }
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, PI * 2);
    ctx.globalAlpha = clamp(alpha);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function bounce(ctx, env) {
    const { age, h, dark, scale } = env;
    const radius = clamp(h * 0.69, 8.2, 15);
    const track = env.b.flight;
    const { strength, b, contacts, travel, at } = track;
    const p = at(age);
    const r = radius * p.scale,
      glow = dark ? "#ffa250" : "#ee6821";
    const contact = 1 / (1 + p.clearance / (h * 0.74));
    const floor = p.y + p.clearance + r;
    ellipse(
      ctx,
      p.x,
      floor,
      r * (1.42 - 0.45 * contact),
      r * 0.2,
      dark ? "#ff993d" : "#9c4206",
      (0.08 + 0.32 * contact) * p.alpha,
    );
    for (let i = 0; i < contacts.length; i++) {
      const u = (age - contacts[i]) / (92 - i * 17);
      if (u < 0 || u >= 1 || track.tiny) { continue; }
      const pulse = radius * (0.75 + u * 1.65) * (1 - 0.19 * i);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + radius - 0.5, pulse, pulse * 0.245, 0, 0, PI * 2);
      ctx.strokeStyle = glow;
      ctx.globalAlpha = 0.82 * (1 - u) ** 2 * p.alpha;
      ctx.lineWidth = 1.4 - 0.55 * u;
      ctx.stroke();
    }
    // Flecks lie on the actual outbound parabola and stop at first contact.
    const beats = clamp(Math.ceil(track.d / 16), 7, 22);
    for (let i = 0; i < beats; i++) {
      const born = ((i + 0.15) * travel) / beats;
      const since = age - born;
      if (since < 7 || since > 143) { continue; }
      const spot = at(born),
        weight = 1 - since / 143;
      circle(ctx, spot.x, spot.y, r * (0.07 + 0.16 * weight), glow, weight * 0.94 * strength);
    }
    ctx.save();
    ctx.translate(p.x, p.y + r * p.squash);
    ctx.scale(1 / (1 - p.squash), 1 - p.squash);
    const material = ctx.createRadialGradient(-0.32 * r, -0.48 * r, 0.05 * r, -0.18 * r, -0.22 * r, 1.22 * r);
    ["#fffad9", "#ffdc77", "#ff9637", "#f16c22", "#bf3325"].forEach((c, i) => material.addColorStop(i / 4, c));
    ctx.shadowBlur = radius * 0.54 * scale;
    ctx.shadowColor = dark ? "#ff91359c" : "#d9541e5c";
    circle(ctx, 0, 0, r, material, p.alpha);
    ctx.shadowBlur = 0;
    ctx.clip();
    ctx.save();
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.56 * r, r * 1.03, 0.47, 0, PI * 2);
    ctx.strokeStyle = "#ffefae";
    ctx.globalAlpha = 0.52 * p.alpha;
    ctx.lineWidth = r * 0.135;
    ctx.stroke();
    ctx.restore();
    ellipse(ctx, -0.32 * r, -0.49 * r, 0.23 * r, 0.128 * r, "#ffffff", 0.87 * p.alpha);
    circle(ctx, -0.55 * r, -0.24 * r, 0.078 * r, "#fffccc", 0.8 * p.alpha);
    ctx.restore();
  }

  return { history: 1, draw: bounce, start };
})();
