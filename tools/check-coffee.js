// Local checks for the Low Water Coffee concept site.
// Usage: serve the repo root (npx serve -l 5173 .), then: node tools/check-coffee.js [baseUrl]
// Takes screenshots, tests the subscription builder against hand-calculated
// cases, drives the menu, bag, drawer and newsletter with the keyboard only,
// and reports console errors.
const { chromium } = require('playwright');
const checkMenu = require('./check-menu');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5173/coffee/';
const SHOTS = path.join(__dirname, 'screenshots');
const CONCEPT_ORDER = 'This is a concept site, so nothing was ordered. Low Water Coffee Roasters is a fictional company.';
const CONCEPT_EMAIL = 'This is a concept site, so no email was saved. Low Water Coffee Roasters is a fictional company.';

// Hand-calculated: base price x 2.4 for 2 lb, then 10% off.
const CASES = [
  { coffee: 'crossing', size: 'small', freq: 'two', name: 'Crossing', detail: '12 oz, every 2 weeks', price: '$16.20', full: '$18.00' },
  { coffee: 'clearfork', size: 'large', freq: 'four', name: 'Clear Fork', detail: '2 lb, every 4 weeks', price: '$47.52', full: '$52.80' },
  { coffee: 'slowwater', size: 'large', freq: 'two', name: 'Slow Water', detail: '2 lb, every 2 weeks', price: '$41.04', full: '$45.60' },
];

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (page, tag) => {
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  };

  // Screenshots and layout checks at three widths
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: width === 768 ? 1 : 2 });
    watch(page, width);
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow at ${width}px`, overflow <= 0, `scrollWidth - innerWidth = ${overflow}`);
    const small = await page.evaluate(() => [...document.querySelectorAll('a, button, input')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 44 && r.height > 0)
      .map(({ el, r }) => `${el.tagName.toLowerCase()} "${(el.textContent || el.id).trim().slice(0, 30)}" ${Math.round(r.height)}px`));
    check(`touch targets at least 44px tall at ${width}px`, small.length === 0, small.join('; '));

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
    check(`both photos load at ${width}px`, imgs.length === 2 && imgs.every((i) => i.ok), imgs.map((i) => `${i.file} shown ${i.shown}`).join(', '));

    // Ticker: stacked and centered on phones, 2x2 from 640px, one row from
    // 1100px; every item stays on one line
    const tick = await page.evaluate(() => {
      const ul = document.querySelector('.ticker__inner');
      const rg = document.createRange();
      const items = [...ul.children].map((li) => { rg.selectNodeContents(li); const b = rg.getBoundingClientRect(); return { lines: rg.getClientRects().length, left: b.left, right: b.right, top: Math.round(b.top) }; });
      const box = ul.getBoundingClientRect(), mid = (box.left + box.right) / 2;
      const rows = [...new Set(items.map((i) => i.top))].length;
      const centered = items.every((i) => Math.abs((i.left + i.right) / 2 - mid) < 2);
      return { rows, centered, oneLine: items.every((i) => i.lines === 1), cols: [...new Set(items.map((i) => Math.round(i.left)))].length };
    });
    const want = width < 640 ? 4 : width < 1100 ? 2 : 1;
    check(`ticker at ${width}px: ${want === 4 ? 'stacked and centered' : want === 2 ? '2x2' : 'one row'}, each item on one line`,
      tick.rows === want && tick.oneLine && (want !== 4 || tick.centered), `${tick.rows} row${tick.rows === 1 ? "" : "s"}${want === 4 ? (tick.centered ? ', centered' : ', not centered') : ''}`);

    // Product photos: each card shows its bag, 4:5, filling the card, with
    // alt text that names the coffee
    const bags = await page.evaluate(async () => {
      const out = [];
      for (const li of document.querySelectorAll('.product')) {
        const img = li.querySelector('.product__art img');
        if (!img) { out.push({ ok: false, file: 'no img' }); continue; }
        img.scrollIntoView({ block: 'center', behavior: 'instant' });
        await img.decode().catch(() => {});
        const r = img.getBoundingClientRect(), box = img.closest('.product__art').getBoundingClientRect();
        const name = li.querySelector('.product__name').textContent.trim();
        out.push({ file: img.currentSrc.split('/').pop(), shown: `${Math.round(r.width)}x${Math.round(r.height)}`,
          ok: img.complete && img.naturalWidth > 0 && Math.abs(r.width / r.height - 0.8) < 0.01
            && Math.abs(r.width - box.width) < 1 && Math.abs(r.height - box.height) < 1 && img.alt.includes(name) });
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      return out;
    });
    check(`all three product photos load at ${width}px, 4:5 and filling the card, alt names the coffee`, bags.length === 3 && bags.every((b) => b.ok), bags.map((b) => `${b.file} ${b.shown}`).join(', '));
    await page.screenshot({ path: path.join(SHOTS, `coffee-${width}.png`), fullPage: true });
    await page.close();
  }

  // Menu (collapsed below 640px)
  await checkMenu(browser, {
    base: BASE, site: 'coffee', breakpoint: 640,
    keep: ['#bag-btn', '#bag-btn [data-bag-count]'],
    opener: '#bag-btn', dialog: '#bag',
  }, check, watch);

  // Hero photo ratio at the breakpoint edges
  for (const [width, ratio, beside] of [[375, 0.8, false], [599, 0.8, false], [600, 1.6, false], [768, 1.6, false], [1023, 1.6, false], [1024, 0.8, true], [1280, 0.8, true]]) {
    const pg = await browser.newPage({ viewport: { width, height: 900 } });
    await pg.goto(BASE, { waitUntil: 'networkidle' });
    const m = await pg.evaluate(() => {
      const media = document.querySelector('.hero__media').getBoundingClientRect();
      const copy = document.querySelector('.hero__copy').getBoundingClientRect();
      const img = document.querySelector('.hero__media img');
      return { w: media.width, h: media.height, beside: media.top < copy.bottom && media.left >= copy.right, file: img.currentSrc.split('/').pop() };
    });
    check(`hero at ${width}px is ${ratio === 0.8 ? '4:5' : '16:10'}${beside ? ' beside the text' : ''}`,
      Math.abs(m.w / m.h - ratio) < 0.02 && m.beside === beside, `${Math.round(m.w)}x${Math.round(m.h)}, ${m.file}`);
    await pg.close();
  }

  // No WebP may be larger than its JPG
  const imgDir = path.join(__dirname, '..', 'coffee', 'images');
  const bigger = fs.readdirSync(imgDir).filter((f) => f.endsWith('.webp'))
    .filter((f) => fs.statSync(path.join(imgDir, f)).size > fs.statSync(path.join(imgDir, f.replace('.webp', '.jpg'))).size);
  check('every WebP is smaller than its JPG', bigger.length === 0, bigger.join(', '));

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(page, 'interactions');
  await page.goto(BASE, { waitUntil: 'networkidle' });

  // Subscription builder
  const readSub = () => page.evaluate(() => ({
    name: document.querySelector('[data-sub="name"]').textContent,
    detail: document.querySelector('.sub__detail').textContent,
    price: document.querySelector('[data-sub="price"]').textContent,
    full: document.querySelector('[data-sub="full"]').textContent,
    pressed: [...document.querySelectorAll('.chip[aria-pressed="true"]')].map((b) => b.dataset.subCoffee || b.dataset.subSize || b.dataset.subFreq),
  }));
  for (const c of CASES) {
    await page.click(`[data-sub-coffee="${c.coffee}"]`);
    await page.click(`[data-sub-size="${c.size}"]`);
    await page.click(`[data-sub-freq="${c.freq}"]`);
    const r = await readSub();
    check(`subscription ${c.name}, ${c.detail}`,
      r.name === c.name && r.detail === c.detail && r.price === c.price && r.full === c.full && r.pressed.join() === [c.coffee, c.size, c.freq].join(),
      `${r.price}, full ${r.full}, pressed ${r.pressed.join('/')}`);
  }
  await page.click('#sub-start');
  check('Start subscription shows the concept message', (await page.textContent('#sub-note')) === CONCEPT_ORDER);

  // Bag, keyboard only
  await page.goto(BASE, { waitUntil: 'networkidle' });
  async function tabTo(match, max = 40) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      const hit = await page.evaluate((m) => {
        const el = document.activeElement;
        return (el.dataset && el.dataset.add === m) || el.id === m;
      }, match);
      if (hit) return true;
    }
    return false;
  }
  check('Add to bag (Crossing) reachable by Tab', await tabTo('crossing'));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  check('Tab moves on to Add to bag (Clear Fork)', await tabTo('clearfork', 6));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const afterAdd = await page.evaluate(() => ({
    count: document.querySelector('[data-bag-count]').textContent,
    label: document.getElementById('bag-btn').getAttribute('aria-label'),
    toast: document.getElementById('toast').textContent,
    live: document.getElementById('toast').getAttribute('aria-live'),
  }));
  check('bag count reads 3 after three adds', afterAdd.count === '3' && afterAdd.label === 'Bag, 3 items', `${afterAdd.count}, "${afterAdd.label}"`);
  check('confirmation is announced in a live region', afterAdd.live === 'polite' && afterAdd.toast === 'Clear Fork added to your bag. Bag: 3 items.', `"${afterAdd.toast}"`);

  // Open the drawer from the nav Bag button with the keyboard
  await page.focus('body');
  await page.evaluate(() => window.scrollTo(0, 0));
  check('Bag button reachable by Tab', await tabTo('bag-btn'));
  await page.keyboard.press('Enter');
  const drawer = await page.evaluate(() => ({
    open: document.getElementById('bag').open,
    focus: document.activeElement.getAttribute('aria-label'),
    items: [...document.querySelectorAll('#bag-items li')].map((li) => li.textContent),
    subtotal: document.getElementById('bag-subtotal').textContent,
  }));
  check('Enter opens the drawer with focus on Close', drawer.open && drawer.focus === 'Close bag');
  check('drawer lists quantities and subtotal', drawer.items.join(' | ') === 'Crossing$36.00Qty 2, 12 oz, $18.00 each | Clear Fork$22.00Qty 1, 12 oz, $22.00 each' && drawer.subtotal === '$58.00',
    `${drawer.items.join(' | ')}; subtotal ${drawer.subtotal}`);

  let escaped = false;
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => document.getElementById('bag').contains(document.activeElement) || document.activeElement === document.body);
    if (!inside) escaped = true;
  }
  check('Tab keeps focus inside the drawer', !escaped);
  await page.focus('#checkout');
  await page.keyboard.press('Enter');
  check('Check out shows the concept message', (await page.textContent('#checkout-note')) === CONCEPT_ORDER);
  await page.waitForTimeout(400); // let the drawer's opening fade finish
  // The page scrolls smoothly, so earlier focus moves can leave it mid-scroll.
  // Jump to the top without animation so the screenshots match between runs.
  const toTop = () => page.evaluate(() => new Promise((resolve) => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  await toTop();
  await page.screenshot({ path: path.join(SHOTS, 'coffee-drawer-1280.png') });
  await page.setViewportSize({ width: 375, height: 760 });
  await page.waitForTimeout(400);
  await toTop();
  await page.screenshot({ path: path.join(SHOTS, 'coffee-drawer-375.png') });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.keyboard.press('Escape');
  check('Escape closes the drawer', !(await page.evaluate(() => document.getElementById('bag').open)));
  check('focus returns to the Bag button', await page.evaluate(() => document.activeElement.id === 'bag-btn'));

  // Newsletter, keyboard only
  await page.focus('#email');
  await page.keyboard.type('not-an-email');
  await page.keyboard.press('Enter');
  const invalid = await page.evaluate(() => ({ shown: !document.getElementById('email-error').hidden, invalid: document.getElementById('email').getAttribute('aria-invalid'), value: document.getElementById('email').value, active: document.activeElement.id }));
  check('invalid email shows the error', invalid.shown && invalid.invalid === 'true', JSON.stringify(invalid));
  await page.fill('#email', '');
  await page.keyboard.type('reader@example.com');
  await page.keyboard.press('Enter');
  const signup = await page.evaluate(() => ({ focused: document.activeElement.id, text: document.getElementById('signup-done').textContent, formHidden: document.getElementById('signup').hidden }));
  check('valid email shows the concept message', signup.focused === 'signup-done' && signup.text === CONCEPT_EMAIL && signup.formHidden, `"${signup.text}"`);

  check('no console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})();
