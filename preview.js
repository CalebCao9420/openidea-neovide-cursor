"use strict";

// A local stand-in for the snapshot and acknowledgement API, outside the installed web page.
(() => {
  const stage = document.getElementById("stage");
  const native = document.getElementById("native");
  const theme = document.getElementById("theme");
  const cells = document.querySelectorAll("code");
  let draw;
  let themeChanged;
  let snapshot;
  let timer;
  let column = 5;
  let row = 0;
  const paint = () => { native.hidden = draw(snapshot) === true; };
  window.openidea = {
    theme: { dark: true, vars: {} },
    onThemeChange(fn) { themeChanged = fn; },
    caret: { render(fn) { draw = fn; paint(); } },
  };

  function cell() {
    const unit = document.createRange();
    unit.selectNodeContents(cells[1]);
    return { x: unit.getBoundingClientRect().width || 8, y: cells[0].getBoundingClientRect().height };
  }

  function move(col, line) {
    const unit = cell();
    column = Math.max(0, Math.min(col, Math.floor((stage.clientWidth - 4) / unit.x) - 5));
    row = Math.max(0, Math.min(line, cells.length - 1));
    const x = Math.round((column + 5) * unit.x);
    const lineBox = cells[row].getBoundingClientRect();
    const height = lineBox.height;
    const y = lineBox.top - stage.getBoundingClientRect().top;
    native.style.transform = `translate(${x}px,${y}px)`;
    native.style.height = `${height}px`;
    snapshot = {
      width: stage.clientWidth, height: stage.clientHeight, scrollLeft: 0, scrollTop: 0,
      focused: true, composing: false, carets: [{ x, y, width: 2, height, primary: true }],
    };
    if (draw) { paint(); }
  }

  function replay() {
    clearTimeout(timer);
    const path = [[0, 0], [22, 0], [2, 4], [32, 4], [32, 8], [6, 2], [7, 2], [8, 2], [9, 2], [0, 5]];
    function step() {
      move(...path.shift());
      if (path.length) { timer = setTimeout(step, path.length >= 2 && path.length <= 4 ? 95 : 620); }
    }
    step();
  }
  stage.addEventListener("click", event => {
    clearTimeout(timer);
    const unit = cell();
    const box = stage.getBoundingClientRect();
    move(Math.round((event.clientX - box.left) / unit.x) - 5,
      Math.floor((event.clientY - box.top - cells[0].offsetTop) / unit.y));
  });
  stage.addEventListener("keydown", event => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta) {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || !/^[a-z0-9]$/i.test(event.key)) { return; }
      clearTimeout(timer);
      const atEnd = column >= Math.floor((stage.clientWidth - 4) / cell().x) - 5;
      move(atEnd ? 0 : column + 1, atEnd ? (row + 1) % cells.length : row);
      return;
    }
    event.preventDefault();
    clearTimeout(timer);
    move(column + delta[0] * (event.shiftKey ? 12 : 1), row + delta[1] * (event.shiftKey ? 4 : 1));
  });
  theme.onclick = () => {
    const light = document.body.classList.toggle("light");
    theme.textContent = light ? "深色" : "浅色";
    openidea.theme.dark = !light;
    themeChanged?.(openidea.theme);
  };
  bindTrailControls(values => {
    openidea.caret.settings = values;
    openidea.theme.vars["--openidea-plugin-color-trail"] = values.trail;
    themeChanged?.(openidea.theme);
  }, replay);
  document.getElementById("play").onclick = replay;
  window.addEventListener("resize", () => move(column, row));
  move(column, row);
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { timer = setTimeout(replay, 500); }
})();
