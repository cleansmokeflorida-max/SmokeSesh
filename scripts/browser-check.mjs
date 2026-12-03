// Real-browser check of the local preview (not part of `npm test`; needs Playwright + Chromium).
// Two separate browser contexts (= two devices) sign in, chat in real time, report/block, buy the
// kit in test mode and download it. Writes screenshots to docs/screenshots/ and prints a JSON summary.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); // run with NODE_PATH=$(npm root -g) when installed globally
import { createApp } from '../src/server.js';

const server = createApp();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const out = { consoleErrors: [], checks: {} };
const browser = await chromium.launch();
const shot = async (page, name) => { const full = /landing|kit/.test(name); if (full) await page.evaluate(() => window.scrollTo(0, 0)); return page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full }); };
const watch = page => page.on('console', m => { if (m.type() === 'error') out.consoleErrors.push(m.text()); });

try {
  const desk = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const landing = await desk.newPage(); watch(landing);
  await landing.goto(base + '/');
  await landing.click('button[data-interval="weekly"]');
  out.checks.weeklyToggle = (await landing.textContent('.price[data-tier="creator_studio"]')).includes('9.99');
  await landing.click('button[data-interval="monthly"]');
  await shot(landing, 'landing-desktop');
  const kit = await desk.newPage(); watch(kit); await kit.goto(base + '/kit'); await shot(kit, 'kit-desktop');

  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const mob = await phone.newPage(); watch(mob);
  await mob.goto(base + '/');
  out.checks.mobileNoHorizontalScroll = await mob.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await shot(mob, 'landing-mobile');

  // Device A (desktop) and device B (phone) sign in separately.
  const a = await desk.newPage(); watch(a);
  await a.goto(base + '/app');
  await a.fill('#display-name', 'Host Device'); await a.check('#age'); await a.click('#signin-form button[type=submit]');
  await a.waitForSelector('#shell:not(.hidden)');
  await a.fill('#room-name', 'Friday Game Night'); await a.click('#room-form button');
  await a.waitForSelector('#room-title:has-text("Friday Game Night")');

  const b = await phone.newPage(); watch(b);
  await b.goto(base + '/app');
  await b.fill('#display-name', 'Phone Guest'); await b.check('#age'); await b.click('#signin-form button[type=submit]');
  await b.waitForSelector('#room-list button');
  await b.click('#room-list button'); await b.click('#join-btn');
  await b.waitForSelector('#composer-input:not([disabled])');
  await b.fill('#composer-input', 'hey from my phone'); await b.click('#send-btn');
  await a.waitForSelector('.msg:has-text("hey from my phone")', { timeout: 5000 });
  out.checks.realtimeBtoA = true;
  await a.fill('#composer-input', 'welcome in! first session starts at 8'); await a.press('#composer-input', 'Enter');
  await b.waitForSelector('.msg:has-text("welcome in!")', { timeout: 5000 });
  out.checks.realtimeAtoB = true;

  // Report from the phone (dialog), then block.
  await b.click('.msg:has-text("welcome in!") button:has-text("Report")');
  await b.selectOption('#report-reason', 'other'); await b.click('#report-form button[value=submit]');
  await b.waitForSelector('#chat-status:has-text("Report sent")');
  out.checks.reportFromPhone = true;
  await shot(b, 'app-mobile-chat');

  // Test-mode kit purchase: declined first, then succeeds, then download is listed.
  await a.click('#kit-btn'); await a.waitForSelector('#checkout-box:not(.hidden)');
  await a.click('[data-outcome="failed"]'); await a.waitForSelector('#billing-status:has-text("declined")');
  out.checks.declinedNoAccess = (await a.locator('#downloads li').count()) === 0;
  await a.click('#kit-btn'); await a.click('[data-outcome="succeeded"]');
  await a.waitForSelector('#downloads li');
  const dl = a.waitForEvent('download'); await a.click('#downloads a >> nth=1'); const file = await dl;
  out.checks.kitDownload = file.suggestedFilename();
  await shot(a, 'app-desktop-after-purchase');
  await a.click('#refund-btn'); await a.waitForSelector('#billing-status:has-text("Refunded")');
  out.checks.refundRemovesDownload = (await a.locator('#downloads li').count()) === 0;

  // Keyboard: skip link is the first tab stop.
  const k = await desk.newPage(); await k.goto(base + '/'); await k.keyboard.press('Tab');
  out.checks.skipLinkFirstTab = await k.evaluate(() => document.activeElement.className === 'skip');
} finally {
  await browser.close(); server.closeAllConnections?.(); server.close();
}
console.log(JSON.stringify(out, null, 2));
if (out.consoleErrors.length || Object.values(out.checks).some(v => v === false)) process.exit(1);
