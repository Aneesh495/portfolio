import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true } });
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(7500);
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.goto(origin);
  await page.getByRole("heading", { name: "Aneesh Krishna", exact: true }).waitFor();
  assert.equal(await page.getByRole("navigation", { name: "Primary" }).count(), 0);
  assert.equal(await page.getByRole("button", { name: /^(Menu|Close menu)$/ }).count(), 0);
  const palettePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await palettePage.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await palettePage.goto(origin);
  const colors = async (secondary, link, divider) => palettePage.evaluate(({ secondary, link, divider }) => {
    const body = getComputedStyle(document.body);
    const styled = (selector) => getComputedStyle(document.querySelector(selector));
    return [body.backgroundColor, body.color, styled(secondary).color,
      styled(link).color, styled(divider).borderBottomColor, body.colorScheme];
  }, { secondary, link, divider });
  const palettes = [];
  for (const mode of ['light', 'dark']) {
    await palettePage.evaluate(mode => localStorage.setItem('portfolio-theme', mode), mode);
    await palettePage.goto(origin);
    await palettePage.getByText('CS at Purdue', { exact: true }).waitFor();
    const home = await colors('#home p', '#home nav a', '#home a[aria-label="Engineering notes"]');
    assert.equal(home.at(-1), mode);
    palettes.push(home);
    await palettePage.getByRole('link', { name: 'Engineering notes', exact: true }).click();
    await palettePage.locator('.essay-list').waitFor();
    assert.deepEqual(await colors('.dek', '.essay-list .arrow', '.site-nav'), home,
      'Writing index should use the homepage palette in ' + mode);
    await palettePage.locator('.essay-list a').first().click();
    await palettePage.locator('article .prose').waitFor();
    assert.deepEqual(await colors('.dek', '.meta a', '.site-nav'), home,
      'Essay should use the homepage palette in ' + mode);
  }
  assert.notDeepEqual(...palettes);
  await palettePage.close();
  console.log('Verified identical background, primary text, secondary text, link, and divider colors in both themes.');

  await page.goto(origin);
  const notes = page.getByRole('link', { name: 'Engineering notes' });
  assert.equal(await notes.getAttribute('href'), '/writing/');
  const hero = page.locator('#home');
  const shortcuts = hero.getByRole('navigation', { name: 'Portfolio links' });
  assert.equal(await hero.getByText('CS at Purdue', { exact: true }).count(), 1);
  assert.doesNotMatch(await hero.innerText(), /Incoming @ Optiver|Previously Amazon/);
  assert.deepEqual(await shortcuts.getByRole('link').allTextContents(), ['GitHub', 'LinkedIn', 'Email']);
  assert.deepEqual(await shortcuts.locator(':scope > span[aria-hidden="true"]').allTextContents(), ['·', '·']);
  assert.match(await shortcuts.getByRole('link', { name: 'Email' }).getAttribute('href'), /^mailto:/);
  assert.equal(await shortcuts.getByRole('link', { name: 'GitHub' }).getAttribute('target'), '_blank');
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const linkRow = await shortcuts.boundingBox();
    const notesRow = await notes.boundingBox();
    const heading = await hero.getByRole("heading", { name: "Aneesh Krishna", exact: true }).boundingBox();
    const theme = await hero.getByRole("button", { name: "Toggle theme", exact: true }).boundingBox();
    assert.ok(heading && theme && notesRow);
    const topGutter = width >= 768 ? 20 : 8;
    assert.ok(Math.abs(theme.x + theme.width - notesRow.x - notesRow.width) < 1, "Toggle stays on the content rail");
    assert.ok(Math.abs(theme.y - topGutter) < 1 && theme.y < heading.y);
    assert.ok(theme.width >= 44 && theme.height >= 44 && heading.y < 68);
    if (width < 768) assert.ok(theme.y + theme.height <= heading.y);
    assert.equal(await page.getByRole("navigation", { name: "Primary" }).count(), 0);
    assert.ok(linkRow && notesRow && notesRow.y + notesRow.height < linkRow.y, 'Links must sit below Engineering notes');
    const experienceHeading = await page.locator("#experience h2").boundingBox();
    const experienceRows = await page.locator("#experience .divide-y").boundingBox();
    const projectsHeading = await page.locator("#projects h2").boundingBox();
    assert.ok(experienceHeading && experienceRows && projectsHeading);
    const heroGap = experienceHeading.y - linkRow.y - linkRow.height;
    const projectsGap = projectsHeading.y - experienceRows.y - experienceRows.height;
    const expectedHeroGap = width >= 768 ? 72 : 56;
    const expectedProjectsGap = width >= 768 ? 88 : 68;
    assert.ok(Math.abs(heroGap - expectedHeroGap) <= 1,
      `Hero-to-experience gap at ${width}px: ${heroGap}px`);
    assert.ok(Math.abs(projectsGap - expectedProjectsGap) <= 1,
      `Experience-to-projects gap at ${width}px: ${projectsGap}px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await shortcuts.getByRole('link', { name: 'Portfolio', exact: true }).count(), 0);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await shortcuts.getByRole("link", { name: "Email" }).click();
  await shortcuts.getByRole("status").getByText("Email copied.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "hi@aneeshkrishna.dev");
  await page.locator("#contact a").press("Enter");
  await page.locator("#contact").getByRole("status").getByText("Email copied.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "hi@aneeshkrishna.dev");
  assert.equal(await page.locator("#contact a").getAttribute("href"), "mailto:hi@aneeshkrishna.dev");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: () => Promise.reject(new Error("Clipboard unavailable")),
    }});
  });
  await shortcuts.getByRole("link", { name: "Email", exact: true }).click();
  await shortcuts.getByText("Copy failed", { exact: true }).waitFor();
  assert.notEqual(await shortcuts.getByText("Copy failed", { exact: true }).boundingBox(), null);
  await page.locator("#contact a").press("Enter");
  await page.locator("#contact").getByText("Copy failed", { exact: true }).waitFor();
  assert.notEqual(await page.locator("#contact").getByText("Copy failed", { exact: true }).boundingBox(), null);
  await page.evaluate(() => { delete navigator.clipboard; });

  assert.equal(await page.locator("#experience article").filter({ hasText: "Optiver" }).getByRole("button").count(), 0);
  assert.equal(await notes.locator("[aria-hidden]").textContent(), "→");


  assert.equal(await page.locator("#contact h2").count(), 0);
  assert.equal(await page.locator("#contact").getByText("Inquiries:", { exact: true }).count(), 0);
  await page.locator('#contact a span[aria-hidden="true"]').filter({ hasText: /^hi@aneeshkrishna\.dev$/ }).waitFor();
  assert.ok(await page.locator("#contact a").evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 22);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const label = await page.getByRole("region", { name: "Get in touch" })
      .getByText("Get in touch", { exact: true }).boundingBox();
    const email = await page.locator("#contact a").boundingBox();
    const rows = await page.locator("#projects .divide-y").boundingBox();
    assert.ok(label && email && rows);
    const gap = label.y - rows.y - rows.height;
    const expectedGap = width >= 768 ? 44 : 32;
    assert.ok(Math.abs(gap - expectedGap) <= 1, `Contact sign-off spacing at ${width}px: ${gap}px`);
    assert.ok(Math.abs(label.x - rows.x) < 1 && Math.abs(email.x - rows.x) < 1);
    const lineGap = email.y - label.y - label.height;
    assert.ok(lineGap >= 0 && lineGap <= 6, "The label and address should read as one block");
    assert.ok(email.x + email.width <= width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileAmazon = page.locator("#experience article").filter({ hasText: "Amazon" });
  const mobileCompany = await mobileAmazon.getByText("Amazon", { exact: true }).boundingBox();
  const mobilePeriod = await mobileAmazon.getByText("2026", { exact: true }).boundingBox();
  assert.ok(mobileCompany && mobilePeriod && Math.abs(mobileCompany.x - mobilePeriod.x) < 1 &&
    mobilePeriod.y >= mobileCompany.y + mobileCompany.height, "Mobile keeps the date below the company");

  await page.evaluate(() => document.fonts.ready);
  for (const width of [428, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const rows = await page.locator("#experience article").evaluateAll(articles => articles.map(article => {
      const [title, period] = article.firstElementChild.children;
      const [company, , role] = title.children;
      const titleBounds = company.getBoundingClientRect();
      const roleBounds = role.getBoundingClientRect();
      const periodBounds = period.getBoundingClientRect();
      return { name: company.textContent, left: titleBounds.x, right: periodBounds.right,
        grid: getComputedStyle(article.firstElementChild).gridTemplateColumns,
        y: [titleBounds.y, roleBounds.y, periodBounds.y], height: roleBounds.height, sameLine:
        Math.abs(titleBounds.y - roleBounds.y) < 2 && Math.abs(titleBounds.y - periodBounds.y) < titleBounds.height &&
        roleBounds.right <= periodBounds.left && roleBounds.height <= titleBounds.height + 2 };
    }));
    assert.deepEqual(rows.map(row => row.name), ["Optiver", "Amazon", "Caterpillar"]);
    assert.ok(rows.every(row => row.sameLine && Math.abs(row.left - rows[0].left) < 1 &&
      Math.abs(row.right - rows[0].right) < 1), "Wider phones keep roles and right-aligned periods on one line at " + width + ": " + JSON.stringify(rows));
  }
  await page.setViewportSize({ width: 390, height: 844 });

  const projectsSection = page.locator('#projects');
  assert.deepEqual(await projectsSection.getByRole('heading', { level: 3 }).allTextContents(),
    ['Stratum OS', 'Cinder', 'Cathode', 'Planck', 'Splice', 'Caissa']);
  assert.deepEqual(await projectsSection.getByRole('link', { name: /^Read about / }).allTextContents(), Array(6).fill('Notes'));
  for (const row of await projectsSection.locator("article").all()) {
    assert.equal(await row.getByRole("button").count(), 1);
    assert.equal(await row.getByRole("button").locator("a").count(), 0);
  }
  const firstProject = projectsSection.getByRole("button", { name: "Expand Stratum OS" });
  await firstProject.focus();
  assert.notEqual(await firstProject.evaluate(el => getComputedStyle(el).outlineStyle), "none");
  assert.equal(await firstProject.locator("[data-expand-indicator]").textContent(), "+");
  await firstProject.press("Enter");
  const collapseProject = projectsSection.getByRole("button", { name: "Collapse Stratum OS" });
  assert.equal(await collapseProject.getAttribute("aria-expanded"), "true");
  assert.equal(await collapseProject.locator("[data-expand-indicator]").textContent(), "×");
  await collapseProject.press("Space");
  assert.equal(await firstProject.getAttribute("aria-expanded"), "false");
  assert.equal(await firstProject.locator("[data-expand-indicator]").textContent(), "+");
  const expandAmazon = page.getByRole("button", { name: "Expand Amazon", exact: true });
  await expandAmazon.press("Enter");
  const collapseAmazon = page.getByRole("button", { name: "Collapse Amazon", exact: true });
  assert.equal(await collapseAmazon.getAttribute("aria-expanded"), "true");
  assert.equal(await collapseAmazon.locator("[data-expand-indicator]").textContent(), "×");
  await collapseAmazon.press("Space");
  assert.equal(await expandAmazon.getAttribute("aria-expanded"), "false");
  assert.equal(await expandAmazon.locator("[data-expand-indicator]").textContent(), "+");

  await notes.click();
  assert.equal(new URL(page.url()).pathname, '/writing/');
  await page.getByRole('heading', { name: 'Engineering notes', exact: true }).waitFor();
  assert.equal(await page.locator('.essay-list a').count(), 6);
  assert.equal(await page.locator('link[rel="preload"][href*="newsreader"]').count(), 0);
  assert.equal(await page.getByRole("link", { name: "← Projects", exact: true }).getAttribute("href"), "/#projects");
  assert.deepEqual(await page.locator(".index-foot").evaluate(footer => {
    const css = getComputedStyle(footer);
    return [css.borderTopWidth, css.marginTop];
  }), ["0px", "0px"]);
  assert.ok(!(await page.locator('main').innerText()).includes(String.fromCharCode(0x2014)));
  await page.getByRole("link", { name: "← Projects", exact: true }).click();
  await page.waitForURL(origin + "/#projects");
  await page.waitForFunction(() => {
    const heading = document.querySelector("#projects h2");
    if (!heading) return false;
    const top = heading.getBoundingClientRect().top;
    return top >= 0 && top < innerHeight / 2 && scrollY > 0;
  });
  await page.goto(origin + "/#experience");
  await page.waitForFunction(() => document.querySelector("#experience h2")?.getBoundingClientRect().top < innerHeight / 2 && scrollY > 0);
  await page.goto(origin + "/writing/planck/");
  await page.locator('a[rel="next"]').click();
  await page.waitForURL(origin + "/writing/splice/");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const themeAtBottom = await page.evaluate(() => {
    const before = scrollY;
    const dark = document.documentElement.classList.contains("dark");
    document.querySelector("[data-theme-toggle]").click();
    const result = { before, after: scrollY, changed: dark !== document.documentElement.classList.contains("dark") };
    document.querySelector("[data-theme-toggle]").click();
    return result;
  });
  assert.ok(themeAtBottom.changed && themeAtBottom.before > 0);
  assert.equal(themeAtBottom.after, themeAtBottom.before, "Changing theme should not scroll the page");
  await page.goto(origin + "/writing/");
  const standalone = await browser.newPage({ viewport: { width: 360, height: 760 }, javaScriptEnabled: false });
  await standalone.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  for (const slug of ['stratum', 'cinder', 'cathode', 'planck', 'splice', 'caissa']) {
    const path = '/writing/' + slug + '/';
    const response = await standalone.goto(origin + path);
    assert.equal(response?.status(), 200);
    assert.equal(await standalone.getByRole('heading', { level: 1 }).count(), 1);
    assert.equal(await standalone.locator('link[rel=canonical]').getAttribute('href'),
      'https://aneeshkrishna.dev' + path);
    assert.equal(await standalone.locator('article .prose').count(), 1);
    assert.ok(!(await standalone.locator('article').innerText()).includes(String.fromCharCode(0x2014)),
      slug + ' should not contain em dashes');
    assert.equal(await standalone.getByRole('link', { name: /Source on GitHub/ }).getAttribute('href'),
      'https://github.com/Aneesh495/' + slug);
  }
  await standalone.close();
  // The theme must travel with same-tab navigation in both directions.
  const lightToggle = page.getByRole("button", { name: "Light mode", exact: true });
  assert.equal(await lightToggle.locator("use").getAttribute("href"), "/theme-icons.svg#sun");
  await lightToggle.click();
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("light")), true);
  await page.reload();
  await page.getByRole("button", { name: "Dark mode", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Dark mode", exact: true }).locator("use").getAttribute("href"), "/theme-icons.svg#moon");
  const indexNav = page.locator(".site-nav");
  assert.deepEqual(await indexNav.getByRole("link").allTextContents(), ["← Aneesh Krishna"]);
  assert.equal(await indexNav.getByRole("link").getAttribute("href"), "/");
  assert.ok((await page.locator(".essay-list .eyebrow").first().innerText()).includes("·"));
  const titles = await page.locator(".essay-list .row-title").allTextContents();
  const slugs = ["stratum", "cinder", "cathode", "planck", "splice", "caissa"];
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const auditLinks = async () => {
    const problems = await page.locator("a[href]").evaluateAll(links => links.flatMap(a => {
      const url = new URL(a.href);
      const offsite = /^https?:$/.test(url.protocol) && url.origin !== location.origin;
      const underline = getComputedStyle(a).textDecorationLine.includes("underline");
      const badTarget = offsite && (a.target !== "_blank" || !a.rel.split(" ").includes("noopener"));
      return underline || badTarget ? [a.href] : [];
    }));
    assert.deepEqual(problems, []);
  };

  await page.locator(".essay-list a").nth(2).click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Dark mode", exact: true }).locator("use").getAttribute("href"), "/theme-icons.svg#moon");
  await page.getByRole("button", { name: "Dark mode", exact: true }).press("Enter");
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  const neighboring = page.getByRole("navigation", { name: "Adjacent essays" });
  assert.equal(await neighboring.locator("[rel=prev]").getAttribute("href"), "/writing/cinder/");
  await neighboring.locator("[rel=next]").click();
  await page.waitForURL("**/writing/planck/");
  await page.getByRole("button", { name: "Light mode", exact: true }).waitFor();
  // A cached page can resume with stale classes. Activation must re-read the saved theme.
  for (const eventType of ["prerenderingchange", "pageshow"]) {
    await page.evaluate(eventType => {
      localStorage.setItem("portfolio-theme", "dark");
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      (eventType === "pageshow" ? window : document).dispatchEvent(new Event(eventType));
    }, eventType);
    await page.getByRole("button", { name: "Light mode", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  }
  const snippet = await page.locator(".prose pre code").first().textContent();
  await page.getByRole("button", { name: "Copy code", exact: true }).first().press("Enter");
  await page.getByText("Code copied.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), snippet);
  const copyControl = page.getByRole("button", { name: "Copy code", exact: true }).first();
  assert.equal(await copyControl.innerText(), "");
  assert.equal(await copyControl.locator("use").getAttribute("href"), "/writing/code-icons.svg#check");
  const codeBounds = await page.locator(".prose pre").first().boundingBox();
  const iconBounds = await copyControl.boundingBox();
  assert.ok(iconBounds && codeBounds && iconBounds.x - (codeBounds.x + codeBounds.width) >= 8 && iconBounds.y - codeBounds.y <= 6);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: () => Promise.reject(new Error("Clipboard unavailable")),
    }});
  });
  await copyControl.press("Enter");
  const failure = page.locator(".code-frame .copy-feedback").first();
  await failure.waitFor();
  const failureBounds = await failure.boundingBox();
  const codeAfterFailure = await copyControl.locator("..").locator("pre").boundingBox();
  assert.ok(failureBounds && codeAfterFailure && failureBounds.y >= codeAfterFailure.y + codeAfterFailure.height,
    "Copy-failure feedback must sit below the code");
  assert.equal(await failure.innerText(), "Copy failed");
  assert.equal(await page.evaluate(() => getSelection()?.toString()), snippet);
  await page.evaluate(() => { delete navigator.clipboard; });

  await page.waitForFunction(() => document.querySelector(".code-frame .copy-feedback")?.hidden);
  const topPadding = await page.locator(".prose pre").first().evaluate(el => parseFloat(getComputedStyle(el).paddingTop));
  assert.ok(topPadding <= 16, "copy control must not make room with a tall top band");

  for (let i = 0; i < slugs.length; i++) {
    await page.goto(origin + "/writing/" + slugs[i] + "/");
    assert.equal(await page.locator("h1").textContent(), titles[i]);
    const diagram = page.locator(".technical-diagram");
    const expectedDiagram = {stratum: "StrataFS journal publication and checkpoint", planck: "RISC-V B-type encoding of bge t2, t3, +8"}[slugs[i]];
    assert.equal(await diagram.count(), expectedDiagram ? 1 : 0);
    if (expectedDiagram) {
      assert.equal(await page.getByRole("img", {name: expectedDiagram, exact: true}).count(), 1);
      const originalViewport = page.viewportSize();
      for (const width of [390, 1440]) {
        await page.setViewportSize({width, height: 900});
        const bounds = await diagram.boundingBox();
        const proseBounds = await page.locator(".prose").boundingBox();
        const caption = page.locator(".technical-diagram + figcaption");
        const cap = await caption.boundingBox();
        assert.ok(bounds && proseBounds && cap && Math.abs(bounds.x - proseBounds.x) <= 1 &&
          Math.abs(bounds.width - proseBounds.width) <= 1 && Math.abs(cap.x - bounds.x) <= 1 &&
          Math.abs(cap.width - bounds.width) <= 1, "Technical figure and caption share prose grid");
        const style = await caption.evaluate(el => {const s = getComputedStyle(el);return [s.textAlign,s.fontFamily,s.fontSize,s.lineHeight];});
        assert.equal(style[0], "left");assert.match(style[1], /^Newsreader/);
        if (width === 1440) assert.ok(cap.height <= parseFloat(style[3]) + 1, "Desktop caption should occupy one line");
        await page.evaluate(() => document.fonts.ready);
        const rhythm = await diagram.evaluate((svg, slug) => {
          const fig = svg.parentElement;
          const caption = svg.nextElementSibling;
          const preceding = fig.previousElementSibling;
          const following = fig.nextElementSibling;
          const box = el => el.getBoundingClientRect();
          const ink = () => box(svg.querySelector("g"));
          const measure = () => ({
            above: ink().top - box(preceding).bottom,
            caption: box(caption).top - ink().bottom,
            after: box(following).top - box(caption).bottom,
            width: box(svg).width,
            clippedTop: box(svg).top - ink().top,
            clippedBottom: ink().bottom - box(svg).bottom,
          });
          const current = svg.getAttribute("viewBox");
          const updated = measure();
          // A larger previous viewBox is the controlled old layout.
          svg.setAttribute("viewBox", slug === "planck" ? "13 0 518 253" : "13 0 518 348");
          const previous = measure();
          svg.setAttribute("viewBox", current);
          return { current, updated, previous };
        }, slugs[i]);
        const { current, updated, previous } = rhythm;
        const planck = slugs[i] === "planck";
        assert.equal(current, planck ? "13 10 518 243" : "13 0 518 336");
        assert.ok(updated.clippedTop <= 1 && updated.clippedBottom <= 1,
          "Trimmed viewBox must retain all diagram text: " + JSON.stringify(rhythm));
        const shrink = (planck ? 10 : 12) * updated.width / 518;
        const actual = planck ? previous.above - updated.above : previous.caption - updated.caption;
        assert.ok(Math.abs(actual - shrink) < 1.5, "Remove only requested whitespace: " + JSON.stringify(rhythm));
        assert.ok(Math.abs(updated.after - previous.after) < 1 &&
          Math.abs(planck ? updated.caption - previous.caption : updated.above - previous.above) < 1,
          "Preserve good surrounding spacing: " + JSON.stringify(rhythm));
        console.log(`${slugs[i]} figure rhythm at ${width}px: trimmed ${actual.toFixed(1)}px; after gap ${updated.after.toFixed(1)}px`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      await page.setViewportSize(originalViewport);
      assert.equal(await diagram.locator("desc").count(), 1);
      if (slugs[i] === "planck") {
        assert.equal(await page.locator(".prose pre").filter({hasText: "word bits"}).count(), 0);
        assert.equal(await page.locator(".prose p code").filter({hasText: /^imm\[4:1\]$/}).count(), 1);
        assert.equal(await page.locator(".technical-diagram + figcaption code").count(), 0);
      } else {
        assert.equal(await diagram.locator("text").filter({hasText: "head = new tail"}).getAttribute("x"), "14");
      }
    }
    const proseFont = await page.locator(".prose p").first().evaluate(el => getComputedStyle(el).fontFamily);
    assert.match(proseFont, /^Newsreader/);
    assert.match(await page.locator("h1").evaluate(el => getComputedStyle(el).fontFamily), /Instrument Serif/);
    assert.equal(await page.locator('link[rel="preload"][href="/writing/fonts/newsreader.woff2"]').count(), 1);
    assert.equal(await page.evaluate(async () =>
      (await document.fonts.load('400 20px Newsreader', 'Reading')).some(face => face.status === 'loaded')), true);
    if (await page.locator(".prose pre code").count()) {
      assert.match(await page.locator(".prose pre code").first().evaluate(el => getComputedStyle(el).fontFamily), /IBM Plex Mono/);
    }
    assert.equal(await page.locator(".mast .eyebrow").count(), 0);
    if (i === 0) {
      const originalViewport = page.viewportSize();
      for (const [width, expected] of [[390, 40], [1440, 56]]) {
        await page.setViewportSize({ width, height: 900 });
        const gap = await page.evaluate(() => document.querySelector(".mast h1").getBoundingClientRect().top
          - document.querySelector(".site-nav").getBoundingClientRect().bottom);
        assert.ok(Math.abs(gap - expected) <= 1, `Heading gap at ${width}px: ${gap}px`);
      }
      await page.setViewportSize(originalViewport);
    }
    assert.equal(await page.locator(".meta").innerText(), "Source on GitHub ↗");
    assert.equal(await page.locator(".essay-neighbors [rel=prev]").count(), i > 0 ? 1 : 0);
    assert.equal(await page.locator(".essay-neighbors [rel=next]").count(), i < slugs.length - 1 ? 1 : 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const essayNav = page.locator(".site-nav");
    assert.deepEqual(await essayNav.getByRole("link").allTextContents(), ["Aneesh Krishna", "All notes"]);
    assert.equal(await essayNav.getByRole("link", { name: "Aneesh Krishna", exact: true }).getAttribute("href"), "/");
    assert.equal(await essayNav.getByRole("link", { name: "All notes", exact: true }).getAttribute("href"), "/writing/");
    const source = page.locator(".meta a");
    assert.notEqual(await source.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
    assert.equal(await source.evaluate(el => getComputedStyle(el).textDecorationLine), "none");
    assert.equal(await essayNav.locator(".nav-tools").getByRole("link").count(), 0);
    assert.equal(await essayNav.locator(".nav-tools").getByRole("button").count(), 1);
    const foot = page.locator("footer.foot");
    assert.equal(await foot.locator('a[href="/"]').count(), 0, "The bottom should only link to adjacent notes");
    assert.equal(await foot.getByRole("link").count(), i === 0 || i === slugs.length - 1 ? 1 : 2);
    assert.equal(await page.locator('script[src="/theme.js?v=2"]').count(), 1);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
    if (await page.locator(".copy-code").count()) {
      assert.ok(await page.locator(".copy-code").first().evaluate(el => Number(getComputedStyle(el).opacity)) >= .7);
    }
    if (slugs[i] === "cinder") {
      assert.equal(await page.locator(".prose p code").first().evaluate(el => getComputedStyle(el).display), "inline-block");
    }
    await auditLinks();
  }

  await page.getByRole("link", { name: "All notes", exact: true }).press("Enter");
  await page.waitForURL("**/writing/");
  assert.equal(await page.locator(".essay-list a").count(), 6);
  await page.getByRole("link", { name: "← Aneesh Krishna", exact: true }).click();
  await page.getByRole("button", { name: "Toggle theme" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Toggle theme" }).locator("use").getAttribute("href"), "/theme-icons.svg#sun");
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), true);
  await auditLinks();
  await page.getByRole("button", { name: "Toggle theme" }).press("Enter");
  await page.waitForFunction(() => document.documentElement.classList.contains("light"));
  await notes.click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Dark mode", exact: true }).locator("use").getAttribute("href"), "/theme-icons.svg#moon");
  await page.goBack();
  await notes.waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("light")), true);
  await page.setViewportSize({ width: 1440, height: 900 });
  const heroBounds = await notes.boundingBox();
  const rowsBounds = await page.locator("#projects .divide-y").boundingBox();
  const themeButton = page.getByRole("button", { name: "Toggle theme" });
  const themeIcon = await themeButton.locator("svg").boundingBox();
  const themeHit = await themeButton.boundingBox();
  const expIcon = await page.locator('#experience article button [aria-hidden="true"]').first().boundingBox();
  assert.ok(themeIcon && themeHit && expIcon);
  const right = ({ x, width }) => x + width;
  assert.ok(heroBounds && Math.abs(right(themeHit) - right(heroBounds)) < 1);
  assert.ok(themeHit.width >= 44 && themeHit.height >= 44);
  assert.ok(Math.abs((themeIcon.x + themeIcon.width / 2) - (themeHit.x + themeHit.width / 2)) <= 1);
  assert.ok(heroBounds && rowsBounds && Math.abs(heroBounds.x - rowsBounds.x) < 1 &&
    Math.abs(heroBounds.width - rowsBounds.width) < 1 && heroBounds.width < 840);
  const firstProjectTitle = await projectsSection.getByRole("heading", { name: "Stratum OS" }).boundingBox();
  assert.ok(firstProjectTitle);
  assert.equal(await page.locator("#experience article").count(), 3);
  assert.equal(await page.getByText("Stealth Startup", { exact: true }).count(), 0);
  const experienceDates = [];
  for (const [name, period] of [["Optiver", "Incoming"], ["Amazon", "2026"],
    ["Caterpillar", "2025"]]) {
    const row = page.locator("#experience article").filter({ hasText: name });
    const company = await row.getByText(name, { exact: true }).boundingBox();
    const date = await row.getByText(period, { exact: true }).boundingBox();
    assert.ok(company && date && Math.abs(company.x - firstProjectTitle.x) < 1,
      name + " should share the project title rail");
    assert.ok(date.x > company.x + company.width && right(date) < expIcon.x &&
      Math.abs(date.y - company.y) < company.height, "Dates sit in the right rail on desktop");
    experienceDates.push(right(date));
  }
  assert.ok(experienceDates.every(value => Math.abs(value - experienceDates[0]) < 1));
  const contactEmail = page.locator("#contact a");
  const contactBounds = await contactEmail.boundingBox();
  assert.ok(contactBounds && Math.abs(contactBounds.x - firstProjectTitle.x) < 1);
  assert.equal(await contactEmail.evaluate(el => getComputedStyle(el).fontStyle), "italic");
  const cathode = projectsSection.locator("article").filter({ has: page.getByRole("heading", { name: "Cathode", exact: true }) });
  const frame = cathode.locator("img");
  assert.equal(await frame.count(), 0);
  await cathode.getByRole("button", { name: "Expand Cathode" }).click();
  await frame.waitFor();
  await frame.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("#projects img")?.naturalWidth === 480);
  assert.equal(await page.locator("#projects img").evaluate(img => img.naturalHeight), 360);
  // Desktop pointer feedback must distinguish expandable entries from static text.
  await page.mouse.move(1, 1);
  const experienceToggle = page.locator("#experience article > button").first();
  const projectRow = page.locator("#projects article > div").first();
  for (const row of [experienceToggle, projectRow]) {
    const idle = await row.evaluate(el => getComputedStyle(el).backgroundColor);
    const bounds = await row.evaluate(el => {
      const { left, right } = el.getBoundingClientRect();
      const rail = el.closest("article").getBoundingClientRect();
      return { left, right, railLeft: rail.left, railRight: rail.right, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) };
    });
    assert.ok(bounds.railLeft - bounds.left >= 7, "Hover background needs left breathing room");
    assert.ok(bounds.right - bounds.railRight >= 7, "Hover background needs right breathing room");
    assert.ok(bounds.radius >= 4, "Hover background should have rounded corners");
    await row.hover({ position: { x: 3, y: 20 } });
    await row.evaluate(async (el, before) => {
      await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})));
      if (getComputedStyle(el).backgroundColor === before) throw new Error("Expandable row has no hover feedback");
    }, idle);
    await page.mouse.move(1, 1);
  }
  await page.getByRole("button", { name: "Expand Splice", exact: true }).click();
  await page.getByRole("button", { name: "Collapse Splice", exact: true }).click();
  await page.mouse.move(1, 1);
  const spliceRow = page.getByRole("button", { name: "Expand Splice", exact: true }).locator("..");
  const pointerState = await spliceRow.evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})));
    return { background: getComputedStyle(el).backgroundColor, focused: el.contains(document.activeElement) };
  });
  assert.equal(pointerState.focused, true, "Pointer interaction must not blur the control");
  assert.equal(pointerState.background, "rgba(0, 0, 0, 0)", "Mouse highlight should clear after leaving a clicked row");
  const staticRow = page.locator("#experience article").filter({ hasText: "Optiver" }).locator(":scope > div");
  const staticColor = await staticRow.evaluate(el => getComputedStyle(el).backgroundColor);
  await staticRow.hover();
  assert.equal(await staticRow.evaluate(el => getComputedStyle(el).backgroundColor), staticColor);
  const hit = await cathode.getByRole("button", { name: "Collapse Cathode" }).boundingBox();
  assert.ok(hit && hit.width >= 32 && hit.height >= 32);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector("#projects img")?.decode();
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
  });
  assert.ok(await themeButton.evaluate(button => button.getBoundingClientRect().bottom <= 0), "The hero theme toggle scrolls out of view");
  assert.equal(await page.locator("footer").count(), 0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + "/writing/cinder/");
  const commandBlock = page.locator(".prose pre").filter({ hasText: "readelf -r main.o" });
  const commandFrame = commandBlock.locator("..");
  const commandText = await commandBlock.locator("code").textContent();
  await commandFrame.evaluate(async frame => {
    await document.fonts.ready;
    const pre = frame.querySelector("pre");
    const code = frame.querySelector("code");
    const sample = document.createElement("span");
    sample.style.cssText = "display:block;width:max-content;white-space:pre";
    sample.style.font = getComputedStyle(code).font;
    sample.textContent = code.textContent;
    frame.append(sample);
    const natural = sample.getBoundingClientRect().width;
    sample.remove();
    const padding = parseFloat(getComputedStyle(pre).paddingLeft) + parseFloat(getComputedStyle(pre).paddingRight);
    const gutter = frame.getBoundingClientRect().width - pre.clientWidth;
    frame.style.width = `${natural + padding + gutter - 28}px`;
  });
  await commandFrame.locator(".code-overflow").waitFor({ state: "hidden" });
  assert.equal(await commandFrame.getAttribute("data-soft-wrap"), "");
  assert.ok(await commandBlock.evaluate(pre => pre.scrollWidth <= pre.clientWidth + 1));
  assert.equal(await commandBlock.locator("code").textContent(), commandText);
  await page.setViewportSize({ width: 360, height: 780 });
  for (const [slug, excerpt] of [
    ["stratum", "[PASS] WAL replay"],
    ["cinder", "00000000000000cb"],
    ["splice", "worker"],
  ]) {
    await page.goto(origin + "/writing/" + slug + "/");
    const scroller = page.getByRole("region", { name: "Code sample, scroll horizontally" }).filter({ hasText: excerpt });
    await scroller.waitFor();
    const overflowCue = scroller.locator("..").locator(".code-overflow");
    const copy = scroller.locator("..").getByRole("button", {name: "Copy code"});
    const [beforeScroll, beforeCopy] = await Promise.all([scroller.boundingBox(), copy.boundingBox()]);
    assert.ok(beforeCopy && beforeScroll && beforeCopy.x >= beforeScroll.x + beforeScroll.width + 8,
      "Copy control must be outside even the longest horizontally scrolling first line");
    assert.equal(await overflowCue.innerText(), "Scroll for more →");
    await scroller.focus();
    await scroller.evaluate(pre => { pre.scrollLeft = pre.scrollWidth; });
    await overflowCue.filter({ hasText: "← Scroll back" }).waitFor();
    const [cueBox, scrollBox, afterCopy] = await Promise.all([overflowCue.boundingBox(), scroller.boundingBox(), copy.boundingBox()]);
    assert.ok(afterCopy && scrollBox && afterCopy.x >= scrollBox.x + scrollBox.width + 8,
      "Copy control must stay clear of the scrolled code");
    assert.ok(cueBox && scrollBox && cueBox.y >= scrollBox.y + scrollBox.height,
      "Scroll hint must not overlap the scrollbar");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + "/writing/");
  for (const slug of ["cinder", "cathode"]) {
    const lines = await page.locator(`.essay-list a[href="/writing/${slug}/"] .summary`).evaluate(summary =>
      Math.round(summary.getBoundingClientRect().height / parseFloat(getComputedStyle(summary).lineHeight)));
    assert.equal(lines, 1, slug + " blurb should fit on the desktop index");
  }
  await page.goto(origin + "/writing/cathode/");
  assert.ok((await page.locator(".prose pre").allTextContents()).some(sample => sample.includes("cathode.gif 480 360")));
  assert.match(await page.locator("figcaption").innerText(), /480 × 360/);
  assert.equal(await page.getByText(/In the GIF generated by the command/).count(), 1);
  console.log("Verified shared theme, clipboard, neighboring essays, link behavior, homepage grid and project artifact.");

} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
