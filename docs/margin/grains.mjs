const COLORS = ["#d5a86c", "#b58751", "#f8ce84", "#ffe7b0", "#f9e5c2"];
const TWO_PI = Math.PI * 2;

function makeRandom() {
  let seed = 39107;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function mountGrains(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return;

  const hero = canvas.parentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const random = makeRandom();
  const stars = Array.from({ length: 170 }, () => [random(), random(), random(), random()]);
  const grains = [];
  for (let row = 0; row < 45; row += 1) {
    for (let column = 0; column < 134; column += 1) {
      const x = (column + (random() - 0.5) * 0.78) / 133;
      const z = (row + (random() - 0.5) * 0.9) / 44;
      grains.push([x, z, random(), random()]);
    }
  }

  let width = 0;
  let height = 0;
  let onScreen = true;
  let animation = 0;
  let lastFrame = -1000;
  const pointer = { x: -500, y: -500, power: 0 };

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw(0);
  }

  function draw(time) {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    const small = width < 650;
    const left = width * (small ? 0.16 : 0.39);
    const span = width - left + width * 0.045;
    const phase = reducedMotion.matches ? 0 : time / 3150;

    const glow = context.createRadialGradient(width * 0.86, height * 0.79, 0, width * 0.86, height * 0.79, Math.max(width * 0.39, height * 0.7));
    glow.addColorStop(0, "#9c744237");
    glow.addColorStop(0.64, "#6c61432d");
    glow.addColorStop(1, "#66594000");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    for (const [x, y, brightness, size] of stars) {
      const sx = left + x * span;
      const sy = y * height * 0.91;
      const veil = (small ? Math.max(0, (x - 0.22) / 0.78) : Math.min(1, x * 3)) * (0.3 + brightness * 0.52);
      context.fillStyle = COLORS[Math.floor(size * COLORS.length)];
      context.globalAlpha = veil * (0.82 + Math.sin(phase + x * 48) * 0.17);
      const radius = size > 0.97 ? 1.5 : 0.35 + size * 0.55;
      context.beginPath();
      context.arc(sx, sy, radius, 0, TWO_PI);
      context.fill();
    }

    for (const [x, z, brightness, size] of grains) {
      if (small && brightness < 0.19) continue;
      const ridge = Math.exp(-((x - (0.72 - z * 0.2)) ** 2) / (0.032 + z * 0.01));
      const fold = Math.sin(x * 10.3 + z * 3.7) * 0.052 + Math.sin(x * 4.2 - z * 3.5) * 0.049;
      const breathing = Math.sin(phase + x * 5 + z * 5) * 0.011;
      const baseline = small ? 0.81 : 0.74;
      const sx = left + span * x;
      let sy = height * (baseline + z * 0.55 - ridge * (0.36 + z * 0.29) + fold + breathing);
      if (pointer.power > 0.02) {
        const distance = Math.hypot(pointer.x - sx, pointer.y - sy);
        if (distance < 115) {
          sy += Math.sin(distance / 12 - phase * 4) * (1 - distance / 115) * 13 * pointer.power;
        }
      }
      const edge = Math.min(1, x * 4.4);
      const veil = small ? Math.min(0.84, 0.08 + x * x * 0.91 + z * 0.10) : edge;
      const light = Math.max(0.15, 0.34 + 0.78 * ridge + 0.13 * Math.sin(x * 33 - z * 12));
      context.fillStyle = COLORS[Math.floor(brightness * COLORS.length)];
      context.globalAlpha = Math.min(0.92, veil * light * (0.16 + brightness * 0.69));
      const side = (small ? 0.72 : 0.78) + size * 0.73 + z * 0.26;
      context.fillRect(sx, sy, side, side);
    }
    context.globalAlpha = 1;
  }

  function animate(time) {
    animation = 0;
    if (!onScreen || hero.closest("[hidden]") || reducedMotion.matches || document.hidden) return;
    if (time - lastFrame >= 40) {
      pointer.power *= 0.955;
      draw(time);
      lastFrame = time;
    }
    animation = requestAnimationFrame(animate);
  }

  function resume() {
    if (!animation && onScreen && !reducedMotion.matches && !document.hidden) {
      animation = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    resume();
  }).observe(hero);
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const rect = hero.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.power = 1;
  });
  reducedMotion.addEventListener("change", () => {
    draw(0);
    resume();
  });
  document.addEventListener("visibilitychange", resume);
  resize();
  resume();
}
