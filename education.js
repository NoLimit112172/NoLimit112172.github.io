(() => {
  const track = document.querySelector("#education .education-timeline__track");
  if (!track) return;

  const scale = track.querySelector(".education-timeline__scale");
  const status = track.querySelector(".education-timeline__status");
  const rows = [...track.querySelectorAll(".education-timeline__row")];
  const labels = [...scale.querySelectorAll("span")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => reduceMotion.matches || !Element.prototype.animate;
  const instructions = "选择年份定位院校，点击时间条展开详情。";
  const easing = getComputedStyle(track).getPropertyValue("--edu-ease").trim() || "ease-out";
  const effects = new WeakMap();

  const make = (tag, cls) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.setAttribute("aria-hidden", "true");
    return el;
  };

  function playEffect(element, frames, options) {
    effects.get(element)?.cancel();
    const effect = element.animate(frames, options);
    effects.set(element, effect);
    effect.onfinish = () => {
      if (effects.get(element) === effect) effects.delete(element);
    };
    return effect;
  }

  /* 定位珠、纵向引线、交接脉冲、各轨节点 */
  const cursor = make("span", "education-timeline__cursor");
  const pulse = make("span", "education-timeline__pulse");
  cursor.append(pulse);
  const bead = make("span", "education-timeline__bead");
  const halo = make("span", "education-timeline__bead-halo");
  const dot = make("span", "education-timeline__bead-dot");
  const shape = make("span", "education-timeline__bead-shape");
  dot.append(shape);
  bead.append(halo, dot);
  track.append(cursor, bead);
  for (const row of rows) row.querySelector(".education-timeline__lane").append(make("span", "education-timeline__node"));

  const placeRail = () => {
    track.style.setProperty("--edu-rail-y", `${scale.offsetTop + scale.offsetHeight - 0.75}px`);
  };
  if ("ResizeObserver" in window) {
    new ResizeObserver(placeRail).observe(scale);
  } else {
    window.addEventListener("resize", placeRail, { passive: true });
  }
  placeRail();

  /* ---- 年份选择：一次点击带动定位珠、引线、轨道节点、院校与状态行 ---- */
  let selected = null;
  let selectedIndex = -1;
  let pulseAnim = null;

  const animateStatus = () => {
    if (still() || effects.has(status)) return;
    playEffect(status,
      [{ opacity: .75, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
      { duration: 260, easing: "ease-out" }
    );
  };

  const runHandover = (ordered) => {
    pulseAnim?.cancel();
    if (still() || ordered.length < 2) return;
    const base = cursor.getBoundingClientRect().top;
    const centre = (row) => {
      const r = row.querySelector(".education-timeline__lane").getBoundingClientRect();
      return r.top + r.height / 2 - base - 20;
    };
    const from = centre(ordered[0]);
    const to = centre(ordered[ordered.length - 1]);
    pulseAnim = pulse.animate(
      [
        { transform: `translateY(${from}px)`, opacity: 0 },
        { opacity: 1, offset: .2 },
        { opacity: 1, offset: .8 },
        { transform: `translateY(${to}px)`, opacity: 0 }
      ],
      { duration: 560, delay: 150, easing: "cubic-bezier(.45, 0, .2, 1)" }
    );
  };

  const selectYear = (button, index) => {
    const next = selected === button ? null : button;
    const moved = next && selectedIndex !== -1 && selectedIndex !== index;
    selected?.setAttribute("aria-pressed", "false");
    next?.setAttribute("aria-pressed", "true");
    selected = next;

    const year = next ? Number(next.textContent) : null;
    if (next) track.style.setProperty("--year-position", `${100 * index / labels.length}%`);
    track.toggleAttribute("data-year-selected", year !== null);

    const matching = rows.filter((row) => {
      const start = Number(row.dataset.start);
      const end = row.dataset.end ? Number(row.dataset.end) : Infinity;
      return year !== null && year >= start && year <= end;
    });
    // 按入学先后排序，交接年份里先亮本科、再亮硕士
    const ordered = matching.slice().sort((a, b) => a.dataset.start - b.dataset.start);
    for (const row of rows) {
      row.toggleAttribute("data-highlighted", matching.includes(row));
      row.style.removeProperty("--node-delay");
    }
    if (ordered.length > 1 && !still()) {
      ordered.forEach((row, i) => row.style.setProperty("--node-delay", `${(0.12 + i * 0.34).toFixed(2)}s`));
    }

    status.textContent = year === null
      ? instructions
      : `${year} 年 · ${ordered.map((row) => row.querySelector("h3").textContent.trim()).join(" → ")}`;
    animateStatus();

    if (next && !still()) {
      if (moved) {
        playEffect(shape,
          [
            { transform: getComputedStyle(shape).transform },
            { transform: "scale(1.32, .8)", offset: .3 },
            { transform: "scale(.94, 1.06)", offset: .75 },
            { transform: "scale(1, 1)" }
          ],
          { duration: 480, easing: "ease-out" }
        );
      }
      const haloStyle = getComputedStyle(halo);
      playEffect(halo,
        [
          { opacity: Number(haloStyle.opacity), transform: haloStyle.transform },
          { opacity: .75, transform: "scale(1.3)", offset: .65 },
          { opacity: .35, transform: "scale(1)" }
        ],
        { duration: 560, delay: moved ? 220 : 0, easing: "ease-out", fill: "backwards" }
      );
    } else if (!still()) {
      const haloStyle = getComputedStyle(halo);
      playEffect(halo,
        [{ opacity: Number(haloStyle.opacity), transform: haloStyle.transform }, { opacity: 0, transform: "scale(.9)" }],
        { duration: 200, easing: "ease-out" }
      );
    }
    runHandover(ordered);
    if (next) selectedIndex = index;
  };

  labels.forEach((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "education-timeline__year";
    button.textContent = label.textContent;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectYear(button, index));
    label.replaceWith(button);
  });

  /* ---- 院校详情：高度与内容连贯开合，可从当前帧反向 ---- */
  for (const row of rows) {
    const bar = row.querySelector(".education-timeline__bar-button");
    const details = row.querySelector(".education-timeline__details");
    const summary = details.querySelector("summary");
    const body = details.querySelector(".education-timeline__details-body");
    const content = body.firstElementChild;
    let anim = null;

    const isOpen = () => details.open && !details.hasAttribute("data-closing");
    const syncExpanded = () => bar.setAttribute("aria-expanded", String(isOpen()));

    const finish = () => {
      const finished = anim;
      anim = null;
      body.removeAttribute("data-animating");
      if (details.hasAttribute("data-closing")) {
        details.removeAttribute("data-closing");
        details.open = false;
      }
      finished.cancel();
      syncExpanded();
    };

    const setOpen = (open) => {
      body.inert = !open;
      if (still()) {
        anim?.cancel();
        anim = null;
        body.removeAttribute("data-animating");
        details.removeAttribute("data-closing");
        details.open = open;
        syncExpanded();
        return;
      }
      // 先读出当前这一帧的高度与透明度，再改变方向
      const rendered = details.open;
      const fromHeight = rendered ? body.getBoundingClientRect().height : 0;
      const fromOpacity = rendered ? Number(getComputedStyle(body).opacity) : 0;
      if (anim) { anim.onfinish = null; anim.cancel(); }

      details.toggleAttribute("data-closing", !open);
      if (!rendered) details.open = true;
      syncExpanded();

      const toHeight = open ? content.getBoundingClientRect().height : 0;
      body.setAttribute("data-animating", "");
      const distance = Math.abs(toHeight - fromHeight);
      anim = body.animate(
        [
          { height: `${fromHeight}px`, opacity: fromOpacity },
          { height: `${toHeight}px`, opacity: open ? 1 : 0 }
        ],
        { duration: Math.max(160, Math.min(340, distance * 3.2)), easing, fill: "both" }
      );
      anim.onfinish = finish;
    };

    bar.hidden = false;
    bar.addEventListener("click", () => setOpen(!isOpen()));
    summary.addEventListener("click", (event) => {
      event.preventDefault();
      setOpen(!isOpen());
    });
    details.addEventListener("toggle", syncExpanded);
  }

  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) track.getAnimations?.({ subtree: true }).forEach((animation) => animation.finish());
  });

  status.textContent = instructions;
  status.hidden = false;
})();
