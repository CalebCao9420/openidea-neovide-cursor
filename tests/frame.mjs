import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

// Use the plugin's actual script order, with a controllable clock and a recording canvas.
export function createFrame(devicePixelRatio = 2) {
  const paths = [];
  const strokes = [];
  const clears = [];
  const ctx = {
    globalAlpha: 1,
    clearRect(x, y, width, height) {
      clears.push({ x, y, width, height });
      paths.length = 0;
      strokes.length = 0;
    },
    setTransform() {},
    beginPath() { paths.push([]); },
    moveTo(x, y) { paths.at(-1).push([x, y]); },
    lineTo(x, y) { paths.at(-1).push([x, y]); },
    closePath() {},
    stroke() {
      strokes.push({
        color: this.strokeStyle, alpha: this.globalAlpha, width: this.lineWidth, blur: this.shadowBlur,
      });
    },
    fill() { this.fillAlpha = this.globalAlpha; },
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
    onThemeChange(fn) { refresh = fn; },
    caret: { render(fn) { render = fn; paint(); } },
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
    requestAnimationFrame(fn) { raf = fn; return 1; },
    cancelAnimationFrame() { raf = null; },
    setTimeout(fn) { timer = fn; return 2; },
    clearTimeout() { timer = null; },
  });
  const read = name => readFileSync(new URL("../web/" + name, import.meta.url), "utf8");
  for (const [, name] of read("index.html").matchAll(/<script src="([^"]+)"/g)) {
    runInContext(read(name), sandbox, { filename: name });
  }
  return {
    paths, strokes, clears, ctx, canvas,
    get pending() { return !!(raf || timer); },
    send(x, y = 0, height = 20, options = {}) {
      snapshot = {
        width: 800, height: 400, scrollLeft: 0, scrollTop: 0, focused: true, composing: false,
        carets: [{ x, y, width: 2, height, primary: true }], ...options,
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
