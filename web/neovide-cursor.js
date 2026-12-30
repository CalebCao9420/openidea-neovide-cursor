"use strict";

// The same entry point runs in each OpenIDEA editor pane and in the local preview.
(() => {
  const painter = new TrailPainter(document.querySelector("canvas"));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let applied;
  let options;
  let viewport = null;
  let latest = null;
  let trails = [];
  let frame = null;
  let timer = null;

  // #region Animation clock
  function cancelTick() {
    if (null !== frame) { cancelAnimationFrame(frame); }
    if (null !== timer) { clearTimeout(timer); }
    frame = null;
    timer = null;
  }

  function reset() {
    cancelTick();
    viewport = null;
    trails = [];
    painter.clear();
    return false;
  }

  function animate(now) {
    const painted = options.mode === "classic"
      ? painter.draw(trails, viewport, now, options)
      : paintEffects(painter, trails, viewport, now, options);
    if (!painted) {
      cancelTick();
      return false;
    }
    if (null === frame) {
      frame = requestAnimationFrame(tick);
      // A sandboxed frame may miss its first refresh after being hidden.
      // Whichever clock fires first cancels the other. Both stop at rest.
      timer = setTimeout(tick, 50);
    }
    return true;
  }

  function tick() {
    cancelTick();
    if (!animate(performance.now())) {
      // Registration replays the last snapshot. Answer false once at rest so
      // OpenIDEA resumes its normal blinking without waiting for another key.
      openidea.caret.render(render);
    }
  }

  // #endregion

  // #region Editor snapshots
  function readSettings() {
    applied = openidea.caret.settings;
    const next = effectSettings(applied, openidea.theme);
    const switched = options && options.mode !== next.mode;
    const retuned = options && next.settings && Object.keys(next.settings).some(key =>
      next.settings[key] !== options.settings?.[key]);
    options = next;
    if (switched || retuned) {
      // Applying a mode must not replay a movement or mix two sets of timing values.
      cancelTick();
      painter.clear();
      trails = trails.map(trail => newTrack(trail.rect));
    }
  }

  function newTrack(rect) {
    return options.mode === "classic" ? new CaretTrail(rect) : new EffectTrack(rect);
  }

  function render(snapshot) {
    // Pick up a replaced settings map even when the theme and ink are unchanged.
    if (applied !== openidea.caret.settings) { readSettings(); }
    const fresh = latest !== snapshot;
    latest = snapshot;
    const { width, height, scrollLeft, scrollTop, focused, composing, dragging, carets } = snapshot;
    const reduced = reducedMotion.matches || openidea.theme?.vars?.["--openidea-reduce-motion"] === "1";
    if (reduced || !focused || !width || !height) { return reset(); }

    const ratio = window.devicePixelRatio || 1;
    if (viewport && (width !== viewport.width || ratio !== viewport.ratio ||
        scrollLeft !== viewport.scrollLeft || scrollTop !== viewport.scrollTop)) {
      reset();
    } else if (viewport && height !== viewport.height) {
      // Bottom breadcrumbs can appear on the same click that moves the caret.
      // Keep local positions that are visible both before and after the resize.
      const sharedHeight = Math.min(viewport.height, height);
      if (trails.some(({ rect }) => rect.y < 0 || rect.y + rect.height > sharedHeight)) {
        reset();
      } else {
        viewport.height = height;
      }
    }
    if (composing) {
      // Keep the last settled targets through preedit. Discard any in-flight
      // motion so cancellation at the same position doesn't replay a jump.
      if (null !== frame) {
        cancelTick();
        painter.clear();
        trails = trails.map(trail => newTrack(trail.rect));
      }
      return false;
    }
    if (!carets.length) { return reset(); }
    if (!viewport) {
      viewport = { width, height, ratio, scrollLeft, scrollTop };
    }
    if (carets.length !== trails.length || carets.some((r, i) => r.primary !== trails[i].rect.primary)) {
      // The primary head follows the pointer as a rectangle grows, shrinks
      // or reverses. Never animate a new row from an unrelated old row.
      const primary = dragging && trails.find(trail => trail.rect.primary);
      trails = carets.map(rect => rect.primary && primary ? primary : newTrack(rect));
    }
    const now = performance.now();
    carets.forEach((rect, i) => {
      // A theme refresh or the final acknowledgement replays the same snapshot.
      const hasOrigin = fresh && rect.primary && Number.isFinite(rect.fromX) && Number.isFinite(rect.fromY);
      if (hasOrigin) { trails[i] = newTrack({ ...rect, x: rect.fromX, y: rect.fromY }); }
      if (options.mode === "classic") {
        trails[i].move(rect, now, dragging, options.motion);
      } else if (carets.length > 16 && !rect.primary) {
        // Large rectangular selections keep every caret visible. Animate only the head.
        trails[i].rect = rect;
        trails[i].env = null;
      } else {
        trails[i].move(rect, now, dragging, options, viewport, hasOrigin);
      }
    });
    return animate(now);
  }

  const refresh = () => {
    readSettings();
    openidea.caret.render(render);
  };
  openidea.onThemeChange(refresh);
  reducedMotion.addEventListener("change", refresh);
  window.addEventListener("pagehide", reset);
  refresh();
  // #endregion
})();
