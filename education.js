(() => {
  const track = document.querySelector(".education-timeline__track");
  if (!track) return;

  const status = track.querySelector(".education-timeline__status");
  const rows = [...track.querySelectorAll(".education-timeline__row")];
  const yearLabels = [...track.querySelectorAll(".education-timeline__scale span")];
  const instructions = "选择年份定位院校，点击时间条展开详情。";
  let selectedButton = null;

  function selectYear(button, index) {
    const nextButton = selectedButton === button ? null : button;
    selectedButton?.setAttribute("aria-pressed", "false");
    nextButton?.setAttribute("aria-pressed", "true");
    selectedButton = nextButton;

    const year = selectedButton ? Number(selectedButton.textContent) : null;
    track.toggleAttribute("data-year-selected", year !== null);
    track.style.setProperty("--year-position", `${100 * index / yearLabels.length}%`);

    const matching = rows.filter((row) => {
      const start = Number(row.dataset.start);
      const end = row.dataset.end ? Number(row.dataset.end) : Infinity;
      const matches = year !== null && year >= start && year <= end;
      row.toggleAttribute("data-highlighted", matches);
      return matches;
    });

    if (year === null) {
      status.textContent = instructions;
    } else {
      // Keep the handover in chronological order, even though the newest row is listed first.
      const names = matching.reverse().map((row) => row.querySelector("h3").textContent.trim());
      status.textContent = `${year} 年 · ${names.join(" → ")}`;
    }
  }

  yearLabels.forEach((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "education-timeline__year";
    button.textContent = label.textContent;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectYear(button, index));
    label.replaceWith(button);
  });

  for (const row of rows) {
    const bar = row.querySelector(".education-timeline__bar-button");
    const details = row.querySelector(".education-timeline__details");
    bar.hidden = false;
    bar.addEventListener("click", () => { details.open = !details.open; });
    details.addEventListener("toggle", () => { bar.setAttribute("aria-expanded", String(details.open)); });
  }

  status.textContent = instructions;
  status.hidden = false;
})();
