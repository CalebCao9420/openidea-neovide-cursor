"use strict";

// This page runs directly from disk. Share the renderer's options and
// ranges without a fetch request or a second settings store.
const MODE_HINTS = {
  classic: "沿移动方向拉伸，停下时恢复原生光标。",
  ribbon: "跳远一些，看丝带在途中翻转。",
  focus: "长距离跳转时，光环收拢到新光标。",
  flow: "快速转向试试，比较几种线条在转角处的变化。",
  inkbrush: "起笔、提按、收笔，随距离调整笔触。",
  comet: "光点沿弧线散落，依次熄灭。",
  bounce: "落地后回弹两次，途中改向会接着当前轨迹走。",
  guide: "跨行各自淡出。同一行近距离横移视为打字，原位重选不触发。",
  knife: "多把飞刀会分波命中，连续输入时各组独立消散。",
  orb: "光球先唤起，再飞向目标，命中后电弧向外散开。",
  sword: "唤起后飞向悬停位，转向光标再突刺。",
};
const CONTROL_NAMES = {
  flowStyle: "线条样式",
  flowSoftness: "转弯柔和度",
  knifeCount: "每次投出的飞刀数",
  knifeSpeed: "飞入速度",
  knifeRadius: "随机半径",
  knifeCurve: "飞刀加速曲线",
  orbAim: "飞行方向",
  orbSize: "光球直径",
  orbSpeed: "光球速度",
  orbStart: "唤起时间",
  orbFade: "光球消散时间",
  swordLaunch: "唤起方式",
  swordSize: "剑长",
  swordRadius: "唤起半径",
  swordCruise: "入位速度",
  swordCurve: "飞入弧度",
  swordHover: "悬停时间",
  swordSpeed: "突刺速度",
  swordPower: "突刺加速曲线",
  swordFade: "飞剑消散时间",
};
const CHOICE_NAMES = {
  original: "原版",
  softflow: "柔弧",
  silk: "游丝",
  mist: "薄雾",
  end: "从上一光标飞向新光标",
  start: "从新光标飞向上一光标",
  draw: "出鞘",
  sweep: "侧掠",
  burst: "弹射",
};

function modePanel(mode) {
  const container = document.createElement("div");
  container.className = "mode-panel";
  const inputs = {};
  for (const [name, spec] of Object.entries(MODE_CONTROLS[mode])) {
    const key = settingKey(mode, name);
    const label = document.createElement("label");
    label.textContent = CONTROL_NAMES[key];
    const [value, min, max, step] = spec;
    const choice = typeof value === "string";
    const field = document.createElement(choice ? "select" : "input");
    field.name = field.id = key;
    if (choice) {
      for (const item of spec) { field.add(new Option(CHOICE_NAMES[item], item)); }
      label.className = "select";
    } else {
      label.className = "slider";
      Object.assign(field, { type: "range", min, max, step });
      field.dataset.unit =
        {
          size: " px",
          radius: " px",
          start: " ms",
          hover: " ms",
          fade: " ms",
          softness: "%",
          curve: "%",
          power: "%",
          count: " 把",
        }[name] ?? "×";
    }
    field.value = String(value);
    inputs[name] = field;
    label.append(field);
    if (!choice) { label.append(document.createElement("output")); }
    container.append(label);
  }
  return { container, inputs };
}

function bindTrailControls(apply, replay) {
  const get = (id) => document.getElementById(id);
  const form = get("controls"),
    mode = get("mode");
  const panels = {};
  for (const key of Object.keys(MODE_CONTROLS)) {
    const panel = modePanel(key);
    panels[key] = panel;
    get("tuning").append(panel.container);
  }
  const fields = [...form.querySelectorAll("input, select")];
  const defaults = new Map(fields.map((field) => [field, field.type === "checkbox" ? field.checked : field.value]));
  const update = () => {
    const values = {};
    for (const field of fields) {
      if (field.type === "range") {
        const n = field.valueAsNumber;
        values[field.name] = n;
        const unit = field.dataset.unit ?? (field.name === "stretch" ? "×" : " ms");
        field.nextElementSibling.value = field.name === "glow" ? n.toFixed(2) : n + unit;
      } else {
        values[field.name] = field.type === "checkbox" ? field.checked : field.value;
      }
    }
    const classic = mode.value === "classic";
    get("classic").hidden = !classic;
    get("custom").hidden = !classic || values.preset !== "custom";
    get("glow-row").hidden = !values.glowEnabled;
    get("hint").textContent = MODE_HINTS[mode.value];
    get("tuning").hidden = !panels[mode.value];
    for (const [key, panel] of Object.entries(panels)) { panel.container.hidden = key !== mode.value; }
    panels.flow.inputs.softness.parentElement.hidden = values.flowStyle === "original";
    get("reset").disabled = !classic && !panels[mode.value];
    const { ink, motion } = trailSettings(values);
    get("ink").textContent = '"' + ink + '"';
    get("head").textContent = motion.leadingMs;
    get("tail").textContent = Number((motion.jumpMs * motion.stretch).toFixed(1));
    apply(Object.freeze(values));
  };
  const play = () => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { replay(); }
  };
  form.addEventListener("input", update);
  form.addEventListener("change", play);
  get("reset").onclick = () => {
    const selector = mode.value === "classic" ? "#classic, #custom" : ".mode-panel:not([hidden])";
    for (const field of fields) {
      if (!field.closest(selector)) { continue; }
      if (field.type === "checkbox") {
        field.checked = defaults.get(field);
      } else {
        field.value = defaults.get(field);
      }
    }
    update();
    play();
  };
  update();
}
