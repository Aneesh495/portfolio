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
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
