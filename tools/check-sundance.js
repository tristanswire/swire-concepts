// Local checks for the Sundance concept site.
// Usage: serve the repo root (npx serve -l 5173 .), then: node tools/check-sundance.js [baseUrl]
// Takes screenshots, tests the estimator against hand-calculated cases,
// drives the menu and the booking dialog with the keyboard only, and
// reports console errors.
const { chromium } = require('playwright');
const checkMenu = require('./check-menu');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5173/sundance/';
const SHOTS = path.join(__dirname, 'screenshots');

const CASES = [
  { sqft: 2200, stories: 1, material: 'class4', roof: '2,750', low: '$16,500', high: '$23,400' },
  { sqft: 3000, stories: 2, material: 'shingle', roof: '1,875', low: '$8,400', high: '$12,200' },
  { sqft: 5000, stories: 1, material: 'metal', roof: '6,250', low: '$68,800', high: '$93,800' },
];

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // Screenshots and layout checks at three widths
  for (const width of [375, 768, 1024, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: width === 768 ? 1 : 2 });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${width}] ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[${width}] ${e.message}`));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow at ${width}px`, overflow <= 0, `scrollWidth - innerWidth = ${overflow}`);
    const small = await page.evaluate(() => [...document.querySelectorAll('a, button, input, select')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 44 && r.height > 0)
      .map(({ el, r }) => `${el.tagName.toLowerCase()} "${(el.textContent || el.id).trim().slice(0, 30)}" ${Math.round(r.height)}px`));
    check(`touch targets at least 44px tall at ${width}px`, small.length === 0, small.join('; '));
    // Load lazy images, then confirm every picture slot has a decoded photo
    await page.evaluate(async () => {
      for (const img of document.querySelectorAll('[data-picture-slot] img')) {
        img.scrollIntoView({ block: 'center' });
        await img.decode().catch(() => {});
      }
      window.scrollTo(0, 0);
    });
    const imgs = await page.evaluate(() => [...document.querySelectorAll('[data-picture-slot] img')].map((i) => ({
      file: i.currentSrc.split('/').pop(), ok: i.complete && i.naturalWidth > 0, shown: Math.round(i.getBoundingClientRect().width) + 'x' + Math.round(i.getBoundingClientRect().height),
    })));
    check(`all 4 photos load at ${width}px`, imgs.length === 4 && imgs.every((i) => i.ok), imgs.map((i) => `${i.file} shown ${i.shown}`).join(', '));
    await page.screenshot({ path: path.join(SHOTS, `sundance-${width}.png`), fullPage: true });
    await page.close();
  }

  // Hero photo ratio at the breakpoint edges: 4:5 on phones and desktop,
  // 16:10 under the text from 600 to 1023px, beside the text from 1024px.
  for (const [width, ratio, beside] of [[375, 0.8, false], [599, 0.8, false], [600, 1.6, false], [768, 1.6, false], [1023, 1.6, false], [1024, 0.8, true], [1280, 0.8, true]]) {
    const pg = await browser.newPage({ viewport: { width, height: 900 } });
    await pg.goto(BASE, { waitUntil: 'networkidle' });
    const m = await pg.evaluate(() => {
      const media = document.querySelector('.hero__media').getBoundingClientRect();
      const copy = document.querySelector('.hero__copy').getBoundingClientRect();
      const img = document.querySelector('.hero__media img');
      return { w: media.width, h: media.height, beside: media.top < copy.bottom && media.left >= copy.right, file: img.currentSrc.split('/').pop() };
    });
    const r = m.w / m.h;
    check(`hero at ${width}px is ${ratio === 0.8 ? '4:5' : '16:10'}${beside ? ' beside the text' : ''}`,
      Math.abs(r - ratio) < 0.02 && m.beside === beside, `${Math.round(m.w)}x${Math.round(m.h)}, ${m.file}`);
    await pg.close();
  }

  // Menu (collapsed below 1160px)
  await checkMenu(browser, {
    base: BASE, site: 'sundance', breakpoint: 1160,
    keep: ['.topbar__phone', '.topbar [data-book]'],
    opener: '.topbar [data-book]', dialog: '#book-dialog',
  }, check, (pg, tag) => {
    pg.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
    pg.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  });

  // Header rows below the menu breakpoint. Up to 789px: phone and booking
  // in their own bar, then the logo on the left and the menu button on the
  // right. From 790 to 1159px: one row with at least 16px between items, in
  // the order logo, phone, booking, menu. The menu icon lines up with the
  // right text edge at every width.
  for (const [width, oneRow] of [[320, false], [375, false], [768, false], [789, false], [790, true], [1024, true], [1159, true]]) {
    const pg = await browser.newPage({ viewport: { width, height: 800 } });
    await pg.goto(BASE, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    const h = await pg.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const shown = (s) => rect(s).width > 0;
      const cy = (r) => (r.top + r.bottom) / 2;
      const logo = rect('.logo'), menu = rect('.menu-btn');
      const nav = document.querySelector('.nav');
      const edge = nav.getBoundingClientRect().right - parseFloat(getComputedStyle(nav).paddingRight);
      const out = { header: Math.round(rect('.masthead').height), btn: `${Math.round(menu.width)}x${Math.round(menu.height)}`,
        iconOff: Math.round((rect('.menu-btn__icon').right - edge) * 10) / 10 };
      if (shown('.topbar')) {
        const phone = rect('.topbar__phone'), book = rect('.topbar [data-book]');
        out.bar = Math.abs(cy(phone) - cy(book)) < 6 && phone.right <= book.left && book.height <= 48
          && Math.max(phone.bottom, book.bottom) <= Math.min(logo.top, menu.top)
          && Math.abs(cy(logo) - cy(menu)) < 6 && logo.right <= menu.left
          && !shown('.nav__phone') && !shown('.nav__actions [data-book]');
      } else {
        const items = [logo, rect('.nav__phone'), rect('.nav__actions [data-book]'), menu];
        out.same = items.every((r) => Math.abs(cy(r) - cy(items[0])) < 6);
        out.gaps = items.slice(1).map((r, i) => Math.round(r.left - items[i].right));
      }
      return out;
    });
    if (oneRow) check(`${width}px: logo, phone, booking and menu on one row, 16px or more apart`, !!h.same && h.gaps.every((g) => g >= 16), `gaps ${h.gaps}px, header ${h.header}px`);
    else check(`${width}px: phone and booking in their own bar, then logo left and menu right`, h.bar === true, `header ${h.header}px`);
    check(`${width}px: menu icon lines up with the right text edge, button still 44x44`, Math.abs(h.iconOff) <= 0.5 && h.btn === '44x44', `icon ${h.iconOff}px from the text edge, button ${h.btn}`);
    if (width === 1024) {
      await pg.click('.menu-btn'); await pg.waitForTimeout(350);
      const panel = await pg.evaluate(() => { const r = document.getElementById('site-menu').getBoundingClientRect(); return { top: Math.round(r.top), width: Math.round(r.width), header: Math.round(document.querySelector('.masthead').getBoundingClientRect().bottom) }; });
      check('1024px: the open menu drops down full width below the one-row header', panel.top === panel.header && panel.width === 1024, `top ${panel.top}, header ends ${panel.header}`);
    }
    await pg.close();
  }

  // Keyboard focus follows the header on screen: left to right, then top
  // to bottom, at the two-row, one-row and desktop layouts
  for (const width of [375, 790, 1024, 1280]) {
    const pg = await browser.newPage({ viewport: { width, height: 800 } });
    await pg.goto(BASE, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    const t = await checkMenu.headerTabOrder(pg);
    check(`${width}px: Tab moves through the header left to right, top to bottom`, t.inOrder, t.names.join(' > '));
    await pg.close();
  }

  // No WebP may be larger than its JPG
  const fs = require('fs');
  const imgDir = path.join(__dirname, '..', 'sundance', 'images');
  const bigger = fs.readdirSync(imgDir).filter((f) => f.endsWith('.webp'))
    .filter((f) => fs.statSync(path.join(imgDir, f)).size > fs.statSync(path.join(imgDir, f.replace('.webp', '.jpg'))).size);
  check('every WebP is smaller than its JPG', bigger.length === 0, bigger.join(', '));

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[interactions] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[interactions] ${e.message}`));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  // Estimator
  const read = () => page.evaluate(() => ({
    sqft: document.querySelector('[data-out="sqft"]').textContent,
    roof: document.querySelector('[data-out="roof"]').textContent,
    low: document.querySelector('[data-out="low"]').textContent,
    high: document.querySelector('[data-out="high"]').textContent,
    pressed: [...document.querySelectorAll('[aria-pressed="true"]')].map((b) => b.dataset.stories || b.dataset.material),
  }));
  const initial = await read();
  check('default state is 2,200 sq ft, 1 story, Class 4', initial.sqft === '2,200' && initial.pressed.join() === '1,class4', JSON.stringify(initial));

  for (const c of CASES) {
    await page.$eval('#sqft', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, String(c.sqft));
    await page.click(`[data-stories="${c.stories}"]`);
    await page.click(`[data-material="${c.material}"]`);
    const r = await read();
    check(`estimate ${c.sqft} sq ft, ${c.stories} story, ${c.material}`,
      r.roof === c.roof && r.low === c.low && r.high === c.high && r.pressed.join() === `${c.stories},${c.material}`,
      `roof ${r.roof}, ${r.low} to ${r.high}`);
  }

  // Slider by keyboard: from 5,000 press Home, then ArrowRight once
  await page.focus('#sqft');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  const kb = await read();
  const vt = await page.getAttribute('#sqft', 'aria-valuetext');
  check('slider responds to keyboard (Home, ArrowRight gives 1,100)', kb.sqft === '1,100' && vt === '1,100 sq ft', `${kb.sqft}, valuetext "${vt}"`);

  // Dialog, keyboard only
  await page.goto(BASE, { waitUntil: 'networkidle' });
  let opener = null;
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const t = await page.evaluate(() => document.activeElement.textContent.trim());
    if (t === 'Book free inspection') { opener = t; break; }
  }
  check('nav booking button reachable by Tab', !!opener);
  await page.keyboard.press('Enter');
  check('Enter opens the dialog', await page.evaluate(() => document.getElementById('book-dialog').open));
  check('focus moves to the Name field', await page.evaluate(() => document.activeElement.id === 'f-name'));

  // Focus stays inside the dialog while tabbing
  let escaped = false;
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => document.getElementById('book-dialog').contains(document.activeElement) || document.activeElement === document.body);
    if (!inside) escaped = true;
  }
  check('Tab keeps focus inside the dialog', !escaped);

  await page.keyboard.press('Escape');
  check('Escape closes the dialog', !(await page.evaluate(() => document.getElementById('book-dialog').open)));
  check('focus returns to the opener', await page.evaluate(() => document.activeElement.textContent.trim() === 'Book free inspection'));

  // Submit empty, then fill and submit
  await page.keyboard.press('Enter');
  await page.focus('#book-form button[type="submit"]');
  await page.keyboard.press('Enter');
  check('empty submit shows the error and focuses Name', await page.evaluate(() =>
    !document.getElementById('form-error').hidden && document.activeElement.id === 'f-name' &&
    document.getElementById('f-name').getAttribute('aria-invalid') === 'true'));

  await page.focus('#f-name');
  await page.keyboard.type('Jordan Test');
  await page.keyboard.press('Tab'); await page.keyboard.type('817 555 0100');
  await page.keyboard.press('Tab'); await page.keyboard.type('100 Main St, Fort Worth');
  await page.keyboard.press('Tab'); await page.keyboard.press('ArrowDown');
  const day = await page.$eval('#f-day', (el) => el.value);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const successText = await page.evaluate(() => document.activeElement.id === 'success-msg' && document.activeElement.textContent);
  check('valid submit shows the concept message', successText === 'This is a concept site, so no request was sent. Sundance Roofing Co. is a fictional company.', `day=${day}; "${successText}"`);
  await page.setViewportSize({ width: 375, height: 760 });
  await page.screenshot({ path: path.join(SHOTS, 'sundance-dialog-375.png') });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  check('Close button closes the dialog', !(await page.evaluate(() => document.getElementById('book-dialog').open)));

  // A close event that arrives after focus has moved on must leave it there.
  await page.click('[data-book]');
  const kept = await page.evaluate(() => new Promise((resolve) => {
    const dlg = document.getElementById('book-dialog');
    const target = document.getElementById('sqft');
    dlg.close();
    target.focus();
    setTimeout(() => resolve(document.activeElement === target), 100);
  }));
  check('a late close event leaves focus where it moved', kept);

  check('no console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})();
