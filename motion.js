(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const motionAllowed = () => !reducedMotion.matches && finePointer.matches;

  const backdrop = document.querySelector(".hero-backdrop");
  const band = document.querySelector(".intro-wave-band");
  const layer = backdrop?.querySelector(".hero-backdrop__layer");
  const light = backdrop?.querySelector(".hero-backdrop__light");
  const cards = [...document.querySelectorAll(".research-topic")];

  /* ---- 背景高度：从页首一直铺到波浪带底边 ---- */
  if (backdrop && band) {
    const fit = () => {
      const bottom = band.getBoundingClientRect().bottom + window.scrollY;
      backdrop.style.setProperty("--hero-height", `${Math.ceil(bottom)}px`);
    };
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(fit);
      for (const element of [document.querySelector(".site-header"), document.querySelector(".intro"), band]) {
        if (element) observer.observe(element);
      }
    }
    window.addEventListener("resize", fit, { passive: true });
    window.addEventListener("load", fit);
    fit();
  }

  /* ---- 共享的 requestAnimationFrame 循环：指针事件只记录坐标，每帧最多计算、写入一次 ---- */
  const PARALLAX_X = 16;
  const PARALLAX_Y = 11;
  const LIGHT_REST = .5;
  const hero = { pointer: null, rect: null, current: { nx: 0, ny: 0, dx: 0, dy: 0, glow: LIGHT_REST }, target: null, inView: true };
  hero.target = { ...hero.current };

  const cardStates = cards.map((card) => ({
    card,
    pointer: null,
    current: { nx: 0, ny: 0, x: 0, y: 0, spot: 0 },
    target: { nx: 0, ny: 0, x: 0, y: 0, spot: 0 },
  }));

  let frame = 0;
  let lastTime = 0;
  let dirty = false;

  const clamp = (value) => Math.max(-1, Math.min(1, value));
  const ease = (current, target, factor) => {
    let moving = false;
    for (const key in target) {
      const gap = target[key] - current[key];
      if (Math.abs(gap) > .002 * (key === "dx" || key === "dy" || key === "x" || key === "y" ? 100 : 1)) {
        current[key] += gap * factor;
        moving = true;
      } else {
        current[key] = target[key];
      }
    }
    return moving;
  };

  function sampleTargets() {
    dirty = false;
    if (backdrop && layer && light) {
      const rect = backdrop.getBoundingClientRect();
      const p = hero.pointer;
      const inside = p && hero.inView && p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
      if (inside) {
        const localX = p.x - rect.left;
        const localY = p.y - rect.top;
        // 光束静止位置由 CSS 决定（offset 不含 transform）
        const restX = light.offsetLeft + light.offsetWidth / 2;
        const restY = light.offsetTop + light.offsetHeight / 2;
        hero.target = {
          nx: clamp((localX / rect.width) * 2 - 1),
          ny: clamp((localY / rect.height) * 2 - 1),
          dx: localX - restX,
          dy: localY - restY,
          glow: 1,
        };
      } else {
        hero.target = { nx: 0, ny: 0, dx: 0, dy: 0, glow: LIGHT_REST };
      }
    }
    for (const state of cardStates) {
      const p = state.pointer;
      if (!p) {
        state.target = { ...state.target, nx: 0, ny: 0, spot: 0 };
        continue;
      }
      const rect = state.card.getBoundingClientRect();
      const x = p.x - rect.left;
      const y = p.y - rect.top;
      state.target = {
        nx: clamp((x / rect.width) * 2 - 1),
        ny: clamp((y / rect.height) * 2 - 1),
        x,
        y,
        spot: 1,
      };
      // 指针刚进入时高光直接出现在指针处，而不是从左上角滑过来
      if (state.current.spot < .02) {
        state.current.x = x;
        state.current.y = y;
      }
    }
  }

  function writeHero() {
    const { nx, ny, dx, dy, glow } = hero.current;
    layer.style.transform = `translate3d(${(-nx * PARALLAX_X).toFixed(2)}px, ${(-ny * PARALLAX_Y).toFixed(2)}px, 0)`;
    light.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    light.style.opacity = glow.toFixed(3);
  }

  function writeCard({ card, current }) {
    const { nx, ny, x, y, spot } = current;
    const strength = Math.hypot(nx, ny);
    card.style.setProperty("--tilt-x", nx.toFixed(3));
    card.style.setProperty("--tilt-y", ny.toFixed(3));
    card.style.setProperty("--graphic-rotate", strength < .01 ? "none" : `${(-ny).toFixed(3)} ${nx.toFixed(3)} 0 ${(Math.min(strength, 1) * 7).toFixed(2)}deg`);
    card.style.setProperty("--spot-x", `${x.toFixed(1)}px`);
    card.style.setProperty("--spot-y", `${y.toFixed(1)}px`);
    card.style.setProperty("--spot", spot.toFixed(3));
  }

  function step(now) {
    frame = 0;
    const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .05) : 1 / 60;
    lastTime = now;
    if (dirty) sampleTargets();

    let moving = false;
    if (layer && light) {
      // 视差层慢一些、光束快一些，形成前后两层的深度差
      const heroMoving = ease(hero.current, hero.target, 1 - Math.exp(-elapsed / .2));
      if (heroMoving || hero.written !== false) writeHero();
      hero.written = heroMoving;
      moving ||= heroMoving;
    }
    const cardFactor = 1 - Math.exp(-elapsed / .14);
    for (const state of cardStates) {
      const cardMoving = ease(state.current, state.target, cardFactor);
      if (cardMoving || state.written !== false) writeCard(state);
      state.written = cardMoving;
      moving ||= cardMoving;
    }

    if (moving || dirty) {
      frame = requestAnimationFrame(step);
    } else {
      lastTime = 0;
    }
  }

  function schedule() {
    dirty = true;
    if (!frame) frame = requestAnimationFrame(step);
  }

  /* ---- 收束：立即回到静止状态并清除内联样式，交还给 CSS ---- */
  function restHero() {
    hero.current = { nx: 0, ny: 0, dx: 0, dy: 0, glow: LIGHT_REST };
    hero.target = { ...hero.current };
    hero.written = false;
    layer?.style.removeProperty("transform");
    light?.style.removeProperty("transform");
    light?.style.removeProperty("opacity");
  }

  function resetAll() {
    if (frame) cancelAnimationFrame(frame);
    frame = lastTime = 0;
    dirty = false;
    hero.pointer = null;
    restHero();
    for (const state of cardStates) {
      state.pointer = null;
      state.current = { nx: 0, ny: 0, x: 0, y: 0, spot: 0 };
      state.target = { ...state.current };
      state.written = false;
      for (const name of ["--tilt-x", "--tilt-y", "--graphic-rotate", "--spot-x", "--spot-y", "--spot"]) {
        state.card.style.removeProperty(name);
      }
    }
  }

  const usable = (event) => motionAllowed() && event.pointerType !== "touch";

  window.addEventListener("pointermove", (event) => {
    if (!usable(event)) return;
    hero.pointer = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });

  // 指针移出窗口时平滑回正
  document.addEventListener("pointerout", (event) => {
    if (event.relatedTarget || !hero.pointer) return;
    hero.pointer = null;
    schedule();
  });
  window.addEventListener("blur", () => {
    hero.pointer = null;
    for (const state of cardStates) state.pointer = null;
    if (motionAllowed()) schedule();
  });
  // 滚动时指针相对首屏的位置会变化
  window.addEventListener("scroll", () => {
    if (hero.pointer) schedule();
  }, { passive: true });

  for (const state of cardStates) {
    const track = (event) => {
      if (!usable(event)) return;
      state.pointer = { x: event.clientX, y: event.clientY };
      schedule();
    };
    state.card.addEventListener("pointerenter", track);
    state.card.addEventListener("pointermove", track, { passive: true });
    const release = () => {
      if (!state.pointer) return;
      state.pointer = null;
      schedule();
    };
    state.card.addEventListener("pointerleave", release);
    state.card.addEventListener("pointercancel", release);
  }

  // 首屏离开视口时直接回到静止，不在屏幕外继续计算
  if (backdrop && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      hero.inView = entry.isIntersecting;
      if (!hero.inView) restHero();
      else if (hero.pointer && motionAllowed()) schedule();
    }).observe(backdrop);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetAll();
  });
  const syncPreference = () => {
    if (!motionAllowed()) resetAll();
  };
  reducedMotion.addEventListener("change", syncPreference);
  finePointer.addEventListener("change", syncPreference);
})();
