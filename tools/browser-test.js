/* tools/browser-test.js — drives the built page in Chromium and shoots screens.
   node tools/browser-test.js [--shots]
   FONT_DIR=<dir> serves Google Fonts from disk when the sandbox cannot reach it. */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'switchboard.html');
const SHOT_DIR = path.resolve(__dirname, '..', 'dist', 'shots');
const WANT_SHOTS = process.argv.includes('--shots');
const FONT_DIR = process.env.FONT_DIR;

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('\x1b[32m  ok  \x1b[0m' + name); }
  else { fail++; console.log('\x1b[31m FAIL \x1b[0m' + name + (extra ? '\n       ' + String(extra).slice(0, 300) : '')); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });

  async function serveFonts(page) {
    if (!FONT_DIR) return;
    await page.route('https://fonts.googleapis.com/**', r =>
      r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(FONT_DIR, 'fonts.css'), 'utf8') }));
    await page.route('**/f*.woff2', r =>
      r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(FONT_DIR, r.request().url().split('/').pop())) }));
  }

  // Tuesday mid-morning, so every business is open and the roster is on shift.
  // Without this the suite behaves differently depending on when it is run.
  const WHEN = new Date(2026, 8, 1, 10, 30);

  async function open(scheme) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: scheme || 'light' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    try { await page.clock.setFixedTime(WHEN); }
    catch (e) { console.log('  (no clock control in this Playwright build — times will vary)'); }
    await serveFonts(page);
    await page.goto(FILE);
    await page.waitForSelector('.desk', { timeout: 10000 });
    await page.waitForTimeout(500);
    return { ctx, page, errors };
  }

  const agentLines = page => page.$$eval('.bubble.agent .txt', ns => ns.map(n => n.textContent));

  // wait until the agent has produced one more line than before
  async function settle(page, before, timeout = 15000) {
    await page.waitForFunction(
      n => document.querySelectorAll('.bubble.agent .txt').length > n,
      before, { timeout });
    await page.waitForTimeout(120);
    const lines = await agentLines(page);
    return lines[lines.length - 1];
  }

  async function say(page, text) {
    const before = (await agentLines(page)).length;
    await page.fill('#say', text);
    await page.click('#send');
    return settle(page, before);
  }

  let { ctx, page, errors } = await open('light');

  // ---- the call is voice-first ----------------------------------------
  ok('opens on the flagship business', (await page.textContent('.biz-name')).includes('Meridian'));
  ok('shows the voice stage, not a chat box', await page.isVisible('#orb'));
  ok('lists who callers can be put through to', (await page.$$('.rmember')).length >= 4);

  await page.click('#orb');
  await page.waitForSelector('.bubble.agent', { timeout: 8000 });
  const greeting = await page.textContent('.bubble.agent .txt');
  ok('tapping the orb starts the call', /Meridian Auto Care/.test(greeting), greeting);
  ok('the call timer runs', await page.isVisible('#callTimer'));

  // ---- looking a job up, then authorising it ---------------------------
  let r = await say(page, 'hi, I am chasing my van, the plate is 6TRB819');
  ok('looks a live job up by plate', /waiting on you|coil pack|go-ahead/i.test(r), r);
  r = await say(page, 'yes go ahead with it');
  ok('authorises the work without a human', /authorised|crack on/i.test(r), r);
  ok('the authorisation is recorded as an outcome', await page.isVisible('.out-book'));

  // ---- knowledge -------------------------------------------------------
  r = await say(page, 'will servicing with you void my warranty?');
  ok('answers from the business knowledge base', /warranty stands|stamp the book/i.test(r), r);
  ok('the trace shows where the answer came from', /Knowledge base/.test(await page.textContent('.trace-item')));

  // ---- the hand-off ----------------------------------------------------
  r = await say(page, 'can I speak to a real person please');
  ok('offers to help once before handing over', /sort that out for you right here/i.test(r), r);
  r = await say(page, 'no I want an actual person');
  ok('hands over when the caller insists', /putting you through|stay on the line/i.test(r), r);
  await page.waitForSelector('#handover', { timeout: 6000 });
  ok('the transfer screen names the person', /Dana|Priya|Marcus/.test(await page.textContent('.ho-name')));
  await page.waitForSelector('#hoCard:not([hidden])', { timeout: 8000 });
  const hand = await page.textContent('#hoCard');
  ok('the human is handed a summary of the call', /Caller|Reason/.test(hand) && /person/i.test(hand), hand);
  await page.click('#hoDone');
  await page.waitForTimeout(300);

  // ---- a scripted call runs end to end ---------------------------------
  await page.click('[data-sample="book"]');
  await page.waitForFunction(() => {
    const t = document.querySelector('#tape');
    return t && /Done\./i.test(t.textContent);
  }, null, { timeout: 40000 });
  ok('a sample call books an appointment on its own', await page.isVisible('.out-book'));

  // ---- business dashboard ---------------------------------------------
  await page.click('[data-view="activity"]');
  await page.waitForSelector('#view-activity .hero-n', { timeout: 6000 });
  const rate = parseInt(await page.textContent('#view-activity .hero-n'), 10);
  ok('containment leads the business dashboard', rate >= 60 && rate <= 100, 'read ' + rate);
  ok('it is measured against the 85% target', /target/i.test(await page.textContent('.target-legend')));
  ok('shows why calls needed a person', (await page.$$('.reason')).length > 0);
  ok('calls-a-day chart drawn', (await page.$$('#chDays svg rect')).length > 10);
  ok('the live booking reached the diary', /Ruth Mbeki/.test(await page.content()));
  const hit = await page.$('#chDays .hit');
  if (hit) { await hit.hover(); await page.waitForTimeout(200); }
  ok('chart tooltip appears on hover', await page.isVisible('#tipDays.on'));

  // gap -> studio round trip
  const gapBtn = await page.$('[data-answer]');
  ok('unanswered questions are listed', !!gapBtn);
  if (gapBtn) {
    await gapBtn.click();
    await page.waitForSelector('.studio', { timeout: 6000 });
    await page.waitForTimeout(250);
    ok('answering a gap opens Studio with the question in place',
      (await page.$$('[data-faq]')).length > 0 && /knowledge/i.test(await page.getAttribute('.snav[aria-current="true"]', 'data-sec')));
  }

  // ---- studio team -----------------------------------------------------
  await page.click('.snav[data-sec="team"]');
  await page.waitForTimeout(250);
  ok('the team roster is editable', (await page.$$('[data-del-staff]')).length >= 4);
  await page.click('#addStaff');
  await page.waitForTimeout(200);
  ok('a colleague can be added', (await page.$$('[data-del-staff]')).length >= 5);

  await page.click('.snav[data-sec="agent"]');
  await page.waitForTimeout(200);
  await page.fill('#tryQ', 'do you do collection and delivery');
  await page.click('#tryGo');
  await page.waitForTimeout(250);
  ok('studio can test a question against the settings', /ten miles|collect/i.test(await page.textContent('#tryA')));

  // ---- operator console ------------------------------------------------
  await page.click('[data-view="operator"]');
  const OP = '#view-operator ';
  await page.waitForSelector(OP + '.acct-row', { timeout: 6000 });
  ok('operations console shows the fleet', (await page.$$(OP + '.kpi')).length === 6);
  const fleetPill = await page.textContent(OP + '.page-head .pill');
  ok('fleet containment is reported', /Fleet containment \d+%/.test(fleetPill), fleetPill);
  ok('every account is listed', (await page.$$(OP + '.acct-row')).length >= 4);
  ok('containment-by-business chart drawn', (await page.$$(OP + '.charts svg rect')).length >= 4);
  ok('plan usage is shown per account', (await page.$$(OP + '.usebar')).length >= 4);
  await page.click(OP + '.acct-row');
  await page.waitForSelector('#view-activity .hero-n', { timeout: 6000 });
  ok('clicking an account opens that business', await page.isVisible('#view-activity .hero-n'));

  // ---- wizard ----------------------------------------------------------
  await page.click('#addBusiness');
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.fill('#wName', 'Ardent Physio');
  await page.click('#wizNext'); await page.waitForTimeout(150);
  await page.click('[data-preset="clinic"]');
  await page.click('#wizNext'); await page.waitForTimeout(150);
  await page.click('[data-pattern="six"]');
  await page.click('#wizNext'); await page.waitForTimeout(150);
  await page.fill('#wAgent', 'Nia');
  await page.click('#wizNext');
  await page.waitForTimeout(600);
  ok('wizard stands up a new business', (await page.textContent('.call-who .n')) === 'Nia');
  await page.click('#orb');
  await page.waitForSelector('.bubble.agent', { timeout: 8000 });
  r = await say(page, 'how much is a routine appointment');
  ok('the new business answers immediately', /90/.test(r), r);

  const real = errors.filter(e => !/Failed to load resource/.test(e));
  ok('no page errors', real.length === 0, real.join('\n       '));

  // ---- screenshots -----------------------------------------------------
  if (WANT_SHOTS) {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const scheme of ['light', 'dark']) {
      const s = await open(scheme);
      await s.page.click('[data-sample="status"]');
      await s.page.waitForFunction(() => {
        const t = document.querySelector('#tape');
        return t && /waiting on you|coil pack/i.test(t.textContent);
      }, null, { timeout: 30000 });
      await s.page.waitForTimeout(500);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'desk-' + scheme + '.png') });

      // the hand-off screen
      const s2 = await open(scheme);
      await s2.page.click('[data-sample="angry"]');
      await s2.page.waitForSelector('#hoCard:not([hidden])', { timeout: 40000 });
      await s2.page.waitForTimeout(400);
      await s2.page.screenshot({ path: path.join(SHOT_DIR, 'handover-' + scheme + '.png') });
      await s2.ctx.close();

      await s.page.click('[data-view="activity"]');
      await s.page.waitForSelector('.hero-n');
      await s.page.waitForTimeout(400);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'business-' + scheme + '.png') });
      await s.page.click('[data-view="operator"]');
      await s.page.waitForSelector('.acct-row');
      await s.page.waitForTimeout(400);
      await s.page.screenshot({ path: path.join(SHOT_DIR, 'operations-' + scheme + '.png') });
      await s.page.click('[data-view="studio"]');
      await s.page.waitForSelector('.studio');
      await s.page.click('.snav[data-sec="team"]');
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
