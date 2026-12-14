/* Run before page styles so navigation respects the saved choice on first paint. */
(() => {
  const media = matchMedia("(prefers-color-scheme: dark)");
  let choice;
  const sync = () => {
    try {
      choice = localStorage.getItem("portfolio-theme") || "dark";
    } catch {
      choice ||= "dark";
    }
    const dark = choice === "system" ? media.matches : choice !== "light";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
    document.dispatchEvent(new Event("portfolio:theme"));
  };
  // The React provider takes over synchronization on the homepage.
  if (location.pathname.startsWith("/writing")) {
    addEventListener("storage", (event) => {
      if (event.key === "portfolio-theme" || event.key === null) sync();
    });
    addEventListener("pageshow", sync);
    document.addEventListener("prerenderingchange", sync);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") sync();
    });
    media.addEventListener("change", sync);
  }
  sync();
})();
