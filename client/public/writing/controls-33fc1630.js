const root = document.documentElement;
const themeToggle = document.querySelector("[data-theme-toggle]");
if (themeToggle) {
  const update = () => {
    const dark = root.classList.contains("dark");
    const label = dark ? "Light mode" : "Dark mode";
    themeToggle.setAttribute("aria-label", label);
    themeToggle.title = label;
    themeToggle.querySelector("use").setAttribute("href", "/theme-icons.svg#" + (dark ? "sun" : "moon"));
  };
  document.addEventListener("portfolio:theme", update);
  themeToggle.addEventListener("click", () => {
    const next = root.classList.contains("dark") ? "light" : "dark";
    try { localStorage.setItem("portfolio-theme", next); } catch { /* page-only theme */ }
    root.classList.toggle("dark", next === "dark");
    root.classList.toggle("light", next === "light");
    update();
  });
  update();
  themeToggle.hidden = false;
}

for (const code of document.querySelectorAll(".prose pre > code")) {
  const pre = code.parentElement;
  const frame = document.createElement("div");
  frame.className = "code-frame";
  pre.before(frame);
  frame.append(pre);

  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "copy-code";
  copy.setAttribute("aria-label", "Copy code");
  copy.title = "Copy code";
  const svgNS = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(svgNS, "svg");
  const glyph = document.createElementNS(svgNS, "use");
  icon.setAttribute("width", "15");
  icon.setAttribute("height", "15");
  icon.setAttribute("aria-hidden", "true");
  icon.append(glyph);
  copy.append(icon);
  const setGlyph = name => glyph.setAttribute("href", "/writing/code-icons.svg#" + name);
  setGlyph("copy");
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.className = "copy-status";
  const feedback = document.createElement("span");
  feedback.className = "copy-feedback";
  feedback.textContent = "Copy failed";
  feedback.setAttribute("aria-hidden", "true");
  feedback.hidden = true;
  const overflow = document.createElement("span");
  overflow.className = "code-overflow";
  overflow.setAttribute("aria-hidden", "true");
  overflow.hidden = true;
  const meta = document.createElement("div");
  meta.className = "code-meta";
  meta.append(feedback, overflow);
  frame.prepend(status, copy);
  frame.append(meta);
  const updateOverflow = () => {
    const max = pre.scrollWidth - pre.clientWidth;
    const scrollable = max > 1;
    overflow.hidden = !scrollable;
    frame.toggleAttribute("data-overflow", scrollable);
    if (scrollable) {
      const moreToRight = pre.scrollLeft < max - 1;
      overflow.textContent = moreToRight ? "Scroll for more →" : "← Scroll back";
      pre.tabIndex = 0;
      pre.setAttribute("role", "region");
      pre.setAttribute("aria-label", "Code sample, scroll horizontally");
    } else {
      pre.removeAttribute("tabindex");
      pre.removeAttribute("role");
      pre.removeAttribute("aria-label");
    }
  };
  // Wrap only a small overhang; keep horizontal scrolling for genuinely wide samples.
  const maxWrapOverhang = 64;
  const updateLayout = () => {
    frame.removeAttribute("data-soft-wrap");
    const overhang = pre.scrollWidth - pre.clientWidth;
    frame.toggleAttribute("data-soft-wrap", overhang > 1 && overhang <= maxWrapOverhang);
    updateOverflow();
  };
  pre.addEventListener("scroll", updateOverflow, { passive: true });
  let layoutWidth;
  const resize = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width === layoutWidth) return;
    layoutWidth = width;
    updateLayout();
  });
  resize.observe(frame);
  document.fonts?.ready.then(updateLayout);
  updateLayout();
  let reset;
  copy.addEventListener("click", async () => {
    clearTimeout(reset);
    status.textContent = "";
    feedback.hidden = true;
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = "Code copied.";
      setGlyph("check");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = "Could not copy automatically. Code selected for manual copy.";
      copy.title = "Code selected for manual copy";
      feedback.hidden = false;
    }
    reset = setTimeout(() => {
      setGlyph("copy");
      copy.title = "Copy code";
      feedback.hidden = true;
    }, 1800);
  });
}
