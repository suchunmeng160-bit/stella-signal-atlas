import { FIELDS, limitValue, readNumber, shortNumber } from "./budget.mjs";

const TICK_GAP = 13;

function intervalAt(field, value) {
  if (field.max) return field.interval;
  return Math.max(field.interval, 10 ** Math.floor(Math.log10(Math.max(1, value) / 210)));
}

export function mountRuler(container, key, onChange, onOpen) {
  const field = FIELDS[key];
  const template = document.querySelector("#ruler-template");
  container.append(template.content.cloneNode(true));
  const label = container.querySelector("label");
  const input = container.querySelector("input");
  const unit = container.querySelector(".unit");
  const ruler = container.querySelector(".ruler");
  const toggle = container.querySelector(".ruler-toggle");
  const canvas = container.querySelector("canvas");
  const error = container.querySelector(".input-error");
  const context = canvas.getContext("2d");

  label.htmlFor = "input-" + key;
  label.id = "label-" + key;
  input.id = label.htmlFor;
  error.id = "error-" + key;
  input.inputMode = field.integer ? "numeric" : "decimal";
  input.setAttribute("aria-describedby", error.id);
  ruler.id = "ruler-" + key;
  toggle.setAttribute("aria-controls", ruler.id);
  ruler.setAttribute("aria-labelledby", label.id);
  ruler.setAttribute("aria-valuemin", "0");
  unit.textContent = field.unit;

  let value = 0;
  let pointer = null;
  let focusValue = null;
  let pending = 0;
  let width = 0;
  let height = 0;

  function draw() {
    pending = 0;
    if (!context || width <= 0 || height <= 0) return;
    const view = Math.max(0, Math.min(field.max ?? Infinity, focusValue ?? value));
    const interval = pointer?.active ? pointer.interval : intervalAt(field, view);
    const center = width / 2;
    const centerIndex = view / interval;
    const first = Math.max(0, Math.floor(centerIndex - center / TICK_GAP));
    const last = Math.ceil(centerIndex + center / TICK_GAP);
    const majorEvery = field.integer ? 3 : 4;

    context.clearRect(0, 0, width, height);
    context.font = "12px " + getComputedStyle(ruler).fontFamily;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    for (let index = first; index <= last; index += 1) {
      const tickValue = index * interval;
      if (field.max != null && tickValue > field.max) break;
      const x = center + (index - centerIndex) * TICK_GAP;
      const major = index % majorEvery === 0;
      const isEdge = x < 17 || x > width - 17;
      context.globalAlpha = Math.max(0, Math.min(1, Math.min(x, width - x) / 20));
      context.beginPath();
      context.moveTo(Math.round(x) + 0.5, 8);
      context.lineTo(Math.round(x) + 0.5, major ? 25 : 18);
      context.strokeStyle = major ? "#8c948b" : "#aeb5aa";
      context.stroke();
      if (major && !isEdge && Math.abs(x - center) > 37) {
        context.fillStyle = "#56615d";
        context.fillText(shortNumber(tickValue), x, 45);
      }
    }
    context.globalAlpha = 1;
    context.font = "600 12px " + getComputedStyle(ruler).fontFamily;
    context.fillStyle = "#775616";
    context.fillText(shortNumber(value), center, 45);
  }

  function scheduleDraw() {
    if (!pending) pending = requestAnimationFrame(draw);
  }

  new ResizeObserver(([entry]) => {
    const bounds = entry.contentRect;
    width = bounds.width;
    height = bounds.height;
    if (!context || !width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    scheduleDraw();
  }).observe(ruler);

  function textError(message = "") {
    error.textContent = message;
    error.hidden = !message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function reflect() {
    const interval = intervalAt(field, value);
    const accessibleMax = field.max ?? Math.ceil(value / interval + Math.max(10, width / TICK_GAP)) * interval;
    ruler.setAttribute("aria-valuemax", String(accessibleMax));
    ruler.setAttribute("aria-valuenow", String(value));
    ruler.setAttribute("aria-valuetext", shortNumber(value) + " " + field.unit);
    scheduleDraw();
  }

  function change(next, editText = false) {
    const previous = value;
    value = limitValue(key, next);
    textError();
    if (!editText) input.value = String(value);
    reflect();
    if (previous !== value) onChange(key, value);
  }

  input.addEventListener("input", () => {
    const next = readNumber(key, input.value);
    if (next.error) textError(next.error);
    else change(next.value, true);
  });
  input.addEventListener("blur", () => {
    if (error.hidden) input.value = String(value);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
    if (event.key === "Escape" && !error.hidden) {
      textError();
      input.value = String(value);
    }
  });

  ruler.addEventListener("pointerdown", (event) => {
    if (pointer || !event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, value, interval: intervalAt(field, value), active: false };
    ruler.setPointerCapture(event.pointerId);
  });

  ruler.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const delta = event.clientX - pointer.x;
    if (!pointer.active) {
      if (Math.abs(delta) < 4 || Math.abs(event.clientY - pointer.y) > Math.abs(delta)) return;
      pointer.active = true;
      ruler.classList.add("is-dragging");
    }
    focusValue = pointer.value - delta * pointer.interval / TICK_GAP;
    change(Math.round(focusValue / pointer.interval) * pointer.interval);
  });

  function release(event, clicked) {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (!pointer.active && clicked) {
      const rect = ruler.getBoundingClientRect();
      const offset = event.clientX - rect.left - rect.width / 2;
      if (Math.abs(offset) >= TICK_GAP / 2) {
        const target = value + offset * pointer.interval / TICK_GAP;
        change(Math.round(target / pointer.interval) * pointer.interval);
      }
    }
    pointer = null;
    focusValue = null;
    ruler.classList.remove("is-dragging");
    reflect();
  }

  ruler.addEventListener("pointerup", (event) => release(event, true));
  ruler.addEventListener("pointercancel", (event) => release(event, false));
  ruler.addEventListener("lostpointercapture", (event) => release(event, false));

  ruler.addEventListener("keydown", (event) => {
    const interval = intervalAt(field, value);
    const relative = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    if (event.key in relative) change(value + relative[event.key] * interval);
    else if (event.key === "Home") change(0);
    else if (event.key === "End" && field.max != null) change(field.max);
    else return;
    event.preventDefault();
  });

  ruler.addEventListener("wheel", (event) => {
    if (event.ctrlKey || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
    const delta = event.deltaX || event.deltaY;
    if (!delta) return;
    const direction = Math.sign(delta);
    change(value + direction * intervalAt(field, value));
    event.preventDefault();
  }, { passive: false });

  function setOpen(open) {
    ruler.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    const title = (open ? "收起" : "展开") + label.textContent + "刻度尺";
    toggle.setAttribute("aria-label", title);
    toggle.title = title;
  }

  toggle.addEventListener("click", () => {
    const open = ruler.hidden;
    if (open) onOpen(key);
    setOpen(open);
  });

  return {
    input,
    setOpen,
    set(next, visibleLabel = field.label) {
      value = next;
      label.textContent = visibleLabel;
      setOpen(!ruler.hidden);
      input.value = String(value);
      textError();
      reflect();
    },
  };
}
