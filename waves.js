(() => {
  const canvas = document.getElementById("intro-waves");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
  const turn = 2 * Math.PI;
  const layers = [
    { color: "--wave-violet", level: .36, amplitude: .22, cycles: .48, angle: 0, flow: .30 },
    { color: "--wave-lavender", level: .47, amplitude: .20, cycles: .66, angle: 2.1, flow: -.38 },
    { color: "--wave-rose", level: .58, amplitude: .16, cycles: .55, angle: 4, flow: .26 },
    { color: "--wave-mist", level: .70, amplitude: .12, cycles: .80, angle: 1.2, flow: -.34 },
    { color: "--graph-background", level: .86, amplitude: .06, cycles: .45, angle: 3.3, flow: .22 },
  ];

  let width = 0;
  let height = 0;
  let scale = 1;
  let colors = [];
  let phase = 0;
  let speed = 1;
  let pointer = null;
  let inView = !("IntersectionObserver" in window);
  let frame = 0;
  let lastTime = 0;

  function readColors() {
    const style = getComputedStyle(canvas);
    colors = layers.map(({ color }) => style.getPropertyValue(color).trim());
  }

  function layerHeight({ level, amplitude, cycles, angle, flow }, fraction) {
    const position = fraction * cycles * turn;
    const time = phase * flow;
    const wave = Math.sin(position + time + angle);
    const ripple = .3 * Math.sin(position * 1.7 - time * .7 + angle * 1.6);
    return height * (level + amplitude * (wave + ripple));
  }

  function draw() {
    if (!width || !height) return;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    const segments = Math.max(24, Math.ceil(width / 10));
    layers.forEach((layer, index) => {
      context.beginPath();
      context.moveTo(0, layerHeight(layer, 0));
      for (let segment = 1; segment <= segments; segment++) {
        const fraction = segment / segments;
        context.lineTo(fraction * width, layerHeight(layer, fraction));
      }
      context.lineTo(width, height);
      context.lineTo(0, height);
      context.closePath();
      context.fillStyle = colors[index];
      context.fill();
    });
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    scale = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    draw();
  }

  function shouldAnimate() {
    return inView && !document.hidden && !reducedMotion.matches;
  }

  function animate(now) {
    frame = 0;
    if (!shouldAnimate()) return;
    const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
    lastTime = now;
    const overWave = pointer && finePointer.matches && layers.some(
      (layer) => pointer.y >= layerHeight(layer, pointer.x / width),
    );
    const target = overWave ? 2.5 : 1;
    speed += (target - speed) * (1 - Math.exp(-elapsed / .22));
    phase += elapsed * speed;
    draw();
    frame = requestAnimationFrame(animate);
  }

  function syncAnimation() {
    if (shouldAnimate()) {
      if (!frame) frame = requestAnimationFrame(animate);
      return;
    }
    if (frame) cancelAnimationFrame(frame);
    frame = lastTime = 0;
    speed = 1;
    pointer = null;
    draw();
  }

  function capturePointer(event) {
    if (event.pointerType === "touch") return;
    const bounds = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  canvas.addEventListener("pointerenter", capturePointer);
  canvas.addEventListener("pointermove", capturePointer);
  canvas.addEventListener("pointerleave", () => { pointer = null; });
  canvas.addEventListener("pointercancel", () => { pointer = null; });
  document.addEventListener("visibilitychange", syncAnimation);
  reducedMotion.addEventListener("change", syncAnimation);
  darkScheme.addEventListener("change", () => {
    readColors();
    draw();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncAnimation();
    }).observe(canvas);
  }
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  window.addEventListener("resize", resize, { passive: true });

  readColors();
  resize();
  syncAnimation();
})();
