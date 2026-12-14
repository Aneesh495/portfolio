/* Progressive enhancement: HTML remains directly navigable without a cache or JS. */
(() => {
  const index = "/writing/";
  const path = location.pathname;
  const onHome = path === "/";
  if (!onHome && !path.startsWith(index)) return;

  // Do not spend the visitor's data budget or start a chain from a hidden prerender.
  const connection = navigator.connection;
  if (connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType)) return;

  const articleLinks = path === index ? [...document.querySelectorAll(".essay-list a[href]")]
    .map(a => a.getAttribute("href"))
    .filter(href => /^\/writing\/[a-z0-9-]+\/$/.test(href)) : [];
  const articleSelector = 'a[href^="/writing/"]:not([href="/writing/"]):not([target="_blank"]):not([download])';

  const warm = () => {
    if (HTMLScriptElement.supports?.("speculationrules")) {
      const moderate = {
        source: "document",
        where: { selector_matches: onHome || path === index ? articleSelector : ".essay-neighbors a" },
        eagerness: "moderate",
      };
      const neighbors = !onHome && path !== index
        ? [...document.querySelectorAll(".essay-neighbors a")].map(a => a.getAttribute("href")) : [];
      const immediate = onHome ? [index] : articleLinks.length ? articleLinks : neighbors;
      const rules = {
        prefetch: [{ source: "list", urls: immediate }, ...(onHome ? [moderate] : [])],
      };
      const script = document.createElement("script");
      script.type = "speculationrules";
      script.textContent = JSON.stringify(rules);
      document.head.append(script);
      return;
    }

    if (!document.createElement("link").relList.supports("prefetch")) return;
    const seen = new Set();
    const prefetch = href => {
      if (seen.has(href)) return;
      seen.add(href);
      const hint = document.createElement("link");
      hint.rel = "prefetch";
      hint.href = href;
      document.head.append(hint);
    };
    if (onHome) prefetch(index);
    for (const href of articleLinks) prefetch(href);
    if (!onHome && path !== index) {
      for (const link of document.querySelectorAll(".essay-neighbors a")) prefetch(link.getAttribute("href"));
    }
    if (onHome) {
      const nearLink = event => {
        const link = event.target.closest?.(articleSelector);
        if (link) prefetch(link.getAttribute("href"));
      };
      document.addEventListener("pointerover", nearLink, { passive: true });
      document.addEventListener("focusin", nearLink);
    }
  };

  const afterFirstLoad = () => {
    if (document.prerendering) document.addEventListener("prerenderingchange", warm, { once: true });
    else warm();
  };
  if (document.readyState === "complete") afterFirstLoad();
  else addEventListener("load", afterFirstLoad, { once: true });
})();
