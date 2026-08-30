/* tools/browser-test.js — drives the built page in Chromium and shoots screens.
   node tools/browser-test.js [--shots] */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'switchboard.html');
const SHOT_DIR = path.resolve(__dirname, '..', 'dist', 'shots');
const WANT_SHOTS = process.argv.includes('--shots');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('\x1b[32m  ok  \x1b[0m' + name); }
  else { fail++; console.log('\x1b[31m FAIL \x1b[0m' + name + (extra ? '\n       ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
    args: ['--proxy-server=' + (process.env.HTTPS_PROXY || '').replace(/^https?:\/\//, 'http://')]
  });

  // Google Fonts is unreachable from this sandbox's browser, so serve the same
  // files from disk when FONT_DIR is set. Screenshots then show the real faces.
  const FONT_DIR = process.env.FONT_DIR;
  async function serveFonts(page) {
    if (!FONT_DIR) return;
    await page.route('https://fonts.googleapis.com/**', route =>
      route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(FONT_DIR, 'fonts.css'), 'utf8') }));
    await page.route('**/f*.woff2', route => {
      const name = route.request().url().split('/').pop();
      route.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(FONT_DIR, name)) });
    });
  }

  async function open(scheme) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 980 }, colorScheme: scheme || 'light' });
    const page = await ctx.newPage();
    await serveFonts(page);
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    await page.goto(FILE);
    await page.waitForSelector('.desk', { timeout: 10000 });
    await page.waitForTimeout(700);
    return { ctx, page, errors };
  }

  async function say(page, text) {
    await page.fill('#say', text);
    await page.click('#send');
    await page.waitForFunction(() => !document.querySelector('#typing'), null, { timeout: 8000 });
    await page.waitForTimeout(120);
    const bubbles = await page.$$eval('.bubble.agent .txt', ns => ns.map(n => n.textContent));
    return bubbles[bubbles.length - 1] || '';
  }

  // ---- functional pass -------------------------------------------------
  let { ctx, page, errors } = await open('light');

  ok('page renders the desk', await page.isVisible('.call'));
  const greeting = await page.textContent('.bubble.agent .txt');
  ok('agent greets on connect', /Brightleaf/.test(greeting), greeting);

  let r = await say(page, 'do you take delta dental insurance?');
  ok('answers from the knowledge base', /Delta Dental/i.test(r), r);
  ok('trace panel shows the reasoning', (await page.$$('.trace-item')).length > 0);
  const src = await page.textContent('.trace-item');
  ok('trace names its source', /Knowledge base/.test(src), src);

  r = await say(page, 'can i book a cleaning tomorrow at 2pm, my name is Sara Okafor, 07700 900123');
  ok('fills every slot from one sentence',
    /Shall I lock that in|So that is|nearest I have|Any good/i.test(r), r);
  const slots = await page.$$eval('.slot.done', ns => ns.length);
  ok('slot checklist fills in', slots >= 4, 'filled ' + slots);

  r = await say(page, 'yes please');
  if (!/Done\./.test(r)) r = await say(page, 'yes please');   // once to take the offered slot, once to confirm
  ok('confirms the booking', /Done\./.test(r), r);
  ok('booking shows as an outcome', await page.isVisible('.out-book'));

  r = await say(page, 'actually can i speak to a person');
  ok('hands off to a human', /Dana|put you through|closed/i.test(r), r);

  // channel switch restarts the session
  await page.click('[data-chan="sms"]');
  await page.waitForTimeout(400);
  ok('switching channel starts a fresh thread', (await page.$$('.bubble.agent')).length === 1);

  // ---- activity --------------------------------------------------------
  await page.click('[data-view="activity"]');
  await page.waitForSelector('.kpis', { timeout: 5000 });
  ok('dashboard shows the numbers', (await page.$$('.kpi')).length === 6);
  ok('calls-a-day chart drawn', (await page.$$('#chDays svg rect')).length > 10);
  ok('hour-of-day chart drawn', await page.isVisible('#chHours svg'));
  ok('the live booking reached the diary', /Sara Okafor/.test(await page.textContent('.card:has(#chDays)')) || /Sara Okafor/.test(await page.content()));
  const convoRows = await page.$$('.convo-row');
  ok('conversations are logged', convoRows.length > 0);
  await convoRows[0].click();
  await page.waitForTimeout(250);
  ok('a transcript opens', await page.isVisible('.transcript') || /no transcript stored/.test(await page.content()));

  // chart tooltip
  await page.click('[data-view="activity"]');
  const hit = await page.$('#chDays .hit');
  if (hit) { await hit.hover(); await page.waitForTimeout(200); }
  ok('chart tooltip appears on hover', await page.isVisible('#tipDays.on'));

  // ---- studio ----------------------------------------------------------
  await page.click('[data-view="studio"]');
  await page.waitForSelector('.studio', { timeout: 5000 });
  await page.fill('#f_agent\\.name', 'Marguerite');
  await page.fill('#tryQ', 'where are you and where do I park');
  await page.click('#tryGo');
  await page.waitForTimeout(250);
  const ans = await page.textContent('#tryA');
  ok('studio answers a test question', /Alder/.test(ans), ans);

  await page.click('.snav[data-sec="services"]');
  await page.waitForTimeout(200);
  await page.click('#addSvc');
  await page.waitForTimeout(200);
  ok('a service can be added', (await page.$$('[data-del-svc]')).length === 6);

  await page.click('[data-view="desk"]');
  await page.waitForTimeout(500);
  const g2 = await page.textContent('.call-who .n');
  ok('studio edits reach the desk', g2 === 'Marguerite', g2);

  // ---- wizard ----------------------------------------------------------
  await page.click('#addBusiness');
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.fill('#wName', 'Ardent Physio');
  await page.click('#wizNext');
  await page.waitForTimeout(150);
  await page.click('[data-preset="clinic"]');
  await page.click('#wizNext');
  await page.waitForTimeout(150);
  await page.click('[data-pattern="six"]');
  await page.click('#wizNext');
  await page.waitForTimeout(150);
  await page.fill('#wAgent', 'Nia');
  await page.click('#wizNext');
  await page.waitForTimeout(700);
  const who = await page.textContent('.call-who .n');
  ok('wizard stands up a new business', who === 'Nia', who);
  r = await say(page, 'how much is a routine appointment');
  ok('the new business can answer immediately', /90/.test(r), r);

  // font requests fail in this sandbox; only page-level errors matter
  const real = errors.filter(e => !/Failed to load resource/.test(e));
  ok('no page errors', real.length === 0, real.join('\n       '));

  // ---- screenshots -----------------------------------------------------
  if (WANT_SHOTS) {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const scheme of ['light', 'dark']) {
      const s = await open(scheme);
      await s.page.fill('#say', 'hi, can I book a cleaning for thursday afternoon?');
      await s.page.click('#send');
      await s.page.waitForFunction(() => !document.querySelector('#typing'), null, { timeout: 8000 });
      await s.page.waitForTimeout(400);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'desk-' + scheme + '.png') });
      await s.page.click('[data-view="activity"]');
      await s.page.waitForSelector('.kpis');
      await s.page.waitForTimeout(400);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'activity-' + scheme + '.png'), fullPage: false });
      await s.page.click('[data-view="studio"]');
      await s.page.waitForSelector('.studio');
      await s.page.waitForTimeout(300);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'studio-' + scheme + '.png') });
      await s.ctx.close();
    }
    console.log('\nscreenshots in dist/shots/');
  }

  await ctx.close();
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
