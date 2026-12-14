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
  copy.textContent = "Copy";
  copy.className = "copy-code";
  copy.setAttribute("aria-label", "Copy code");
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.className = "copy-status";
  const overflow = document.createElement("span");
  overflow.className = "code-overflow";
  overflow.setAttribute("aria-hidden", "true");
  overflow.hidden = true;
  frame.prepend(status, copy, overflow);
  const updateOverflow = () => {
    const max = pre.scrollWidth - pre.clientWidth;
    const scrollable = max > 1;
    overflow.hidden = !scrollable;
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
  pre.addEventListener("scroll", updateOverflow, { passive: true });
  const resize = new ResizeObserver(updateOverflow);
  resize.observe(pre);
  resize.observe(code);
  updateOverflow();
  let reset;
  copy.addEventListener("click", async () => {
    clearTimeout(reset);
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = "Code copied.";
      copy.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = "Could not copy automatically. Code selected for manual copy.";
      copy.textContent = "Selected";
    }
    reset = setTimeout(() => { copy.textContent = "Copy"; }, 1800);
  });
}
