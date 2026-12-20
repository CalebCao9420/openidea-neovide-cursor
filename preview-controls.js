"use strict";

// The preview is also usable directly from disk, without a server or plugin storage.
function bindTrailControls(apply, replay) {
  const form = document.getElementById("controls");
  const inputs = form.querySelectorAll("input, select");
  const update = () => {
    const values = {};
    for (const field of inputs) {
      if (field.type === "range") {
        const n = field.valueAsNumber;
        values[field.name] = n;
        const output = field.nextElementSibling;
        if (field.name === "stretch") {
          output.value = n.toFixed(1) + "×";
        } else if (field.name === "glow") {
          output.value = n.toFixed(2);
        } else {
          output.value = n + " ms";
        }
      } else {
        values[field.name] = field.type === "checkbox" ? field.checked : field.value;
      }
    }
    document.getElementById("custom").hidden = values.preset !== "custom";
    document.getElementById("glow-row").hidden = !values.glowEnabled;
    const { ink, motion } = trailSettings(values);
    document.getElementById("ink").textContent = '"' + ink + '"';
    document.getElementById("head").textContent = motion.leadingMs;
    document.getElementById("tail").textContent = Number((motion.jumpMs * motion.stretch).toFixed(1));
    apply(Object.freeze(values));
  };
  const play = () => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { replay(); }
  };
  form.addEventListener("input", update);
  form.addEventListener("change", play);
  document.getElementById("reset").onclick = () => {
    form.reset();
    update();
    play();
  };
  update();
}
