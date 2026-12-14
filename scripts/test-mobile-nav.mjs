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
  const header = page.getByRole('banner');
  const menu = header.getByRole('button', { name: /^(Menu|Close menu)$/ });
  const projects = header.getByRole('link', { name: 'Projects', exact: true });
  await menu.press('Enter');
  await projects.waitFor();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  await projects.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'Escape should dismiss the mobile menu');
  assert.equal(await menu.evaluate(button => button === document.activeElement), true, 'focus should return to the menu button');
  assert.equal(await projects.isVisible(), false);

  await menu.press('Enter');
  await projects.press('Enter');
  await page.waitForURL('**/#projects');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'a chosen link should close the menu');
  console.log('Verified keyboard opening, Escape dismissal, focus return and navigation to Projects on mobile.');
  await page.goto(origin);
  const notes = page.getByRole('link', { name: 'Engineering notes' });
  assert.equal(await notes.getAttribute('href'), '/writing/');
  const projectsSection = page.locator('#projects');
  assert.deepEqual(await projectsSection.getByRole('heading', { level: 3 }).allTextContents(),
    ['Stratum OS', 'Cinder', 'Cathode', 'Planck', 'Splice', 'Caissa']);
  assert.equal(await projectsSection.getByRole('link', { name: /^Read about / }).count(), 6);
  await notes.click();
  assert.equal(new URL(page.url()).pathname, '/writing/');
  await page.getByRole('heading', { name: 'Engineering notes', exact: true }).waitFor();
  assert.equal(await page.locator('.essay-list a').count(), 6);
  assert.ok(!(await page.locator('main').innerText()).includes(String.fromCharCode(0x2014)));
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
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
