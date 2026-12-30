import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

// Use the plugin's actual script order, with a controllable clock and a recording canvas.
export function createFrame(devicePixelRatio = 2) {
  const paths = [];
  const strokes = [];
  const clears = [];
  const fills = [];
  const shapes = [];
  const stack = [];
  function record(...args) {
    if (!args.every(Number.isFinite)) { throw new Error("Non-finite drawing coordinate"); }
    shapes.push(args);
  }
  function gradient(...points) {
    record(...points);
    return {
      addColorStop(offset) {
        record(offset);
      },
    };
  }
  const ctx = {
    save() {
      stack.push({
        globalAlpha: this.globalAlpha,
        fillStyle: this.fillStyle,
        shadowColor: this.shadowColor,
        shadowBlur: this.shadowBlur,
        strokeStyle: this.strokeStyle,
        lineWidth: this.lineWidth,
      });
    },
    restore() {
      if (!stack.length) { throw new Error("Unbalanced canvas state"); }
      Object.assign(this, stack.pop());
    },
    rect: record,
    arc(x, y, radius, start, end) {
      if (radius < 0) { throw new Error("Negative arc radius"); }
      record(x, y, radius, start, end);
    },
    ellipse: record,
    scale: record,
    rotate: record,
    translate: record,
    quadraticCurveTo: record,
    bezierCurveTo: record,
    transform: record,
    clip() {},
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fillRect(x, y, width, height) {
      record(x, y, width, height);
      fills.push({ x, y, width, height, alpha: this.globalAlpha, color: this.fillStyle });
    },
    globalAlpha: 1,
    clearRect(x, y, width, height) {
      clears.push({ x, y, width, height });
      fills.length = 0;
      shapes.length = 0;
      paths.length = 0;
      strokes.length = 0;
    },
    setTransform() {},
    beginPath() {
      paths.push([]);
    },
    moveTo(x, y) {
      record(x, y);
      paths.at(-1).push([x, y]);
    },
    lineTo(x, y) {
      record(x, y);
      paths.at(-1).push([x, y]);
    },
    closePath() {},
    stroke() {
      strokes.push({
        color: this.strokeStyle,
        alpha: this.globalAlpha,
        width: this.lineWidth,
        blur: this.shadowBlur,
      });
    },
    fill() {
      this.fillAlpha = this.globalAlpha;
    },
  };
  const canvas = { getContext: () => ctx };
  let now = 0;
  let raf = null;
  let timer = null;
  let render;
  let refresh;
  let snapshot;
  let ready = false;
  const paint = () => {
    if (snapshot) { ready = render(snapshot); }
    return ready;
  };
  const openidea = {
    theme: { dark: true, vars: {} },
    onThemeChange(fn) {
      refresh = fn;
    },
    caret: {
      render(fn) {
        render = fn;
        paint();
      },
    },
  };
  const sandbox = createContext({
    openidea,
    window: {
      devicePixelRatio,
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener() {},
    },
    document: { querySelector: () => canvas },
    performance: { now: () => now },
    requestAnimationFrame(fn) {
      raf = fn;
      return 1;
    },
    cancelAnimationFrame() {
      raf = null;
    },
    setTimeout(fn) {
      timer = fn;
      return 2;
    },
    clearTimeout() {
      timer = null;
    },
  });
  const read = (name) => readFileSync(new URL("../web/" + name, import.meta.url), "utf8");
  for (const [, name] of read("index.html").matchAll(/<script src="([^"]+)"/g)) {
    runInContext(read(name), sandbox, { filename: name });
  }
  return {
    paths,
    strokes,
    clears,
    ctx,
    canvas,
    fills,
    shapes,
    get stackDepth() {
      return stack.length;
    },
    // Read values from the actual plugin scripts, without exporting a testing API in production.
    inspect: (expression) => runInContext(expression, sandbox),
    get pending() {
      return !!(raf || timer);
    },
    send(x, y = 0, height = 20, options = {}) {
      snapshot = {
        width: 800,
        height: 400,
        scrollLeft: 0,
        scrollTop: 0,
        focused: true,
        composing: false,
        carets: [{ x, y, width: 2, height, primary: true }],
        ...options,
      };
      return paint();
    },
    tick(ms, delayed = false) {
      now += ms;
      const callback = delayed ? timer : raf;
      if (!callback) { throw new Error("Missing scheduled animation callback"); }
      callback();
      return ready;
    },
    theme(vars, dark = true) {
      openidea.theme.vars = vars;
      openidea.theme.dark = dark;
      refresh();
      return ready;
    },
    settings(values, notify = true) {
      openidea.caret.settings = Object.freeze({ ...values });
      if (notify) { refresh(); }
      return ready;
    },
  };
}
