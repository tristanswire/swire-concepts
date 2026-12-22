// Menu checks shared by check-sundance.js and check-coffee.js.
// Below the site's breakpoint the section links collapse behind a menu
// button; at and above it the full nav shows and the button is hidden.
const path = require('path');

const SHOTS = path.join(__dirname, 'screenshots');

// opts: { base, site, breakpoint, keep: [selectors shown beside the menu],
//         opener: selector of the header button that opens the site's dialog,
//         dialog: selector of that dialog, firstSection: a menu link's href }
// Tabs from the top of the page through every control in the header and
// reports their names in focus order, and whether that order runs left to
// right within a row and top to bottom between rows. Items whose vertical
// centers are within 10px count as one row.
async function headerTabOrder(page) {
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
  const items = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const item = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.closest('.masthead')) return null;
      const r = a.getBoundingClientRect();
      const name = a.classList.contains('menu-btn') ? 'Menu' : a.textContent.trim().replace(/\s+/g, ' ');
      return { name, left: r.left, right: r.right, cy: (r.top + r.bottom) / 2 };
    });
    if (!item) { if (items.length) break; else continue; }
    items.push(item);
  }
  const inOrder = items.length > 0 && items.every((b, i) => {
    if (i === 0) return true;
    const a = items[i - 1];
    return Math.abs(b.cy - a.cy) <= 10 ? b.left >= a.right - 1 : b.cy > a.cy;
  });
  return { names: items.map((it) => it.name), inOrder };
}

module.exports = async function checkMenu(browser, opts, check, watch) {
  const { base, site, breakpoint, keep, opener, dialog } = opts;
  const settle = (page) => page.waitForTimeout(350); // longer than the 200ms transition

  const state = (page) => page.evaluate(() => {
    const btn = document.querySelector('.menu-btn');
    const menu = document.getElementById(btn.getAttribute('aria-controls'));
    const links = [...menu.querySelectorAll('a')];
    const r = menu.getBoundingClientRect();
    return {
      expanded: btn.getAttribute('aria-expanded'),
      label: btn.getAttribute('aria-label'),
      menuShown: getComputedStyle(menu).visibility === 'visible' && getComputedStyle(menu).opacity === '1',
      locked: getComputedStyle(document.documentElement).overflow === 'hidden',
      focus: document.activeElement === btn ? 'button' : (document.activeElement.textContent || '').trim(),
      linkHeights: links.map((a) => Math.round(a.getBoundingClientRect().height)),
      panel: { left: Math.round(r.left), width: Math.round(r.width), top: Math.round(r.top) },
      headerBottom: Math.round(document.querySelector('.masthead').getBoundingClientRect().bottom),
    };
  });

  // Phone width: the button, its attributes, and what stays beside it
  const page = await browser.newPage({ viewport: { width: 375, height: 760 }, deviceScaleFactor: 2 });
  watch(page, 'menu');
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const btn = await page.evaluate(() => {
    const b = document.querySelector('.menu-btn');
    const r = b.getBoundingClientRect();
    return {
      tag: b.tagName, type: b.type, w: Math.round(r.width), h: Math.round(r.height), shown: getComputedStyle(b).display !== 'none',
      expanded: b.getAttribute('aria-expanded'), label: b.getAttribute('aria-label'), controls: b.getAttribute('aria-controls'),
      target: !!document.getElementById(b.getAttribute('aria-controls')),
    };
  });
  check('375px: menu button is a <button>, at least 44x44', btn.tag === 'BUTTON' && btn.type === 'button' && btn.shown && btn.w >= 44 && btn.h >= 44, `${btn.w}x${btn.h}`);
  check('375px: closed menu button has aria-expanded="false", aria-controls and the name "Menu"',
    btn.expanded === 'false' && btn.target && btn.label === 'Menu', `aria-controls="${btn.controls}"`);

  const beside = await page.evaluate((sels) => {
    const vw = window.innerWidth;
    const b = document.querySelector('.menu-btn').getBoundingClientRect();
    const header = document.querySelector('.masthead').getBoundingClientRect();
    return sels.map((s) => {
      const el = document.querySelector(s); const r = el.getBoundingClientRect();
      const inHeader = r.top >= header.top && r.bottom <= header.bottom && r.left >= 0 && r.right <= vw;
      const overlaps = !(r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom);
      return { s, ok: r.width > 0 && getComputedStyle(el).visibility === 'visible' && inHeader && !overlaps, text: el.textContent.trim().replace(/\s+/g, ' ') };
    });
  }, keep);
  check('375px: primary action stays visible in the header', beside.every((k) => k.ok), beside.map((k) => `"${k.text}"`).join(', '));

  // Closed: Tab follows the header on screen and skips the hidden links;
  // the button shows a focus ring
  const tabbed = await headerTabOrder(page);
  const menuText = await page.evaluate(() => [...document.querySelectorAll('#site-menu a')].map((a) => a.textContent.trim()));
  check('closed: Tab moves through the header left to right, top to bottom, skipping the hidden links',
    tabbed.inOrder && tabbed.names.includes('Menu') && !tabbed.names.some((t) => menuText.includes(t)), tabbed.names.join(' > '));
  await page.focus('.menu-btn');
  await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); // focus by keyboard for :focus-visible
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.menu-btn')); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`; });
  check('menu button shows a visible focus ring', /^solid [23]px/.test(ring), ring);

  // Open and close with the button (mouse)
  await page.click('.menu-btn'); await settle(page);
  let s = await state(page);
  check('button click opens the menu: aria-expanded="true", name "Close menu"', s.expanded === 'true' && s.label === 'Close menu' && s.menuShown, JSON.stringify({ expanded: s.expanded, label: s.label }));
  check('open menu is a full-width panel below the header', s.panel.left === 0 && s.panel.width === 375 && Math.abs(s.panel.top - s.headerBottom) <= 1, `top ${s.panel.top}, header ends ${s.headerBottom}, width ${s.panel.width}`);
  check('menu links are stacked and at least 44px tall', s.linkHeights.length === 4 && s.linkHeights.every((h) => h >= 44), s.linkHeights.join(', '));
  // Measured from where the page was when the menu opened: the Tab order
  // check above can leave it scrolled a little, to bring focus into view.
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(180, 700);
  await page.mouse.wheel(0, 600); await page.waitForTimeout(300);
  const scrolled = (await page.evaluate(() => window.scrollY)) - before;
  check('page scroll is locked while the menu is open', s.locked && scrolled === 0, `overflow hidden: ${s.locked}, wheel moved the page ${scrolled}px (it was at ${before}px)`);
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement.blur()); // no focus ring in the screenshot
  await page.screenshot({ path: path.join(SHOTS, `${site}-375-menu.png`) });
  await page.click('.menu-btn'); await settle(page);
  s = await state(page);
  check('button click closes it again: aria-expanded="false", name "Menu", scroll unlocked', s.expanded === 'false' && s.label === 'Menu' && !s.menuShown && !s.locked);

  // Keyboard: Enter opens, Tab cycles links then back to the button, Escape closes
  await page.focus('.menu-btn');
  await page.keyboard.press('Enter'); await settle(page);
  const order = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); order.push((await state(page)).focus); }
  await page.keyboard.press('Shift+Tab');
  const back = (await state(page)).focus;
  check('Tab moves through the menu links only, then back to the button',
    order.slice(0, 4).join() === menuText.join() && order[4] === 'button', order.join(' > '));
  check('Shift+Tab from the button goes to the last link', back === menuText[3], back);
  await page.keyboard.press('Escape'); await settle(page); // from the last link
  s = await state(page);
  check('Escape closes the menu and returns focus to the button', s.expanded === 'false' && !s.menuShown && s.focus === 'button', `focus: ${s.focus}`);

  // A link click closes the menu and scrolls smoothly to the section
  await page.click('.menu-btn'); await settle(page);
  const href = await page.evaluate(() => document.querySelectorAll('#site-menu a')[1].getAttribute('href'));
  const track = page.evaluate(() => new Promise((resolve) => {
    const seen = new Set(); const t0 = performance.now();
    (function frame() { seen.add(Math.round(window.scrollY)); if (performance.now() - t0 < 1500) requestAnimationFrame(frame); else resolve(seen.size); })();
  }));
  await page.click(`#site-menu a[href="${href}"]`);
  const steps = await track;
  s = await state(page);
  const landed = await page.evaluate((h) => Math.round(document.querySelector(h).getBoundingClientRect().top), href);
  check(`link click closes the menu and scrolls smoothly to ${href}`, s.expanded === 'false' && !s.locked && Math.abs(landed) <= 2 && steps > 3,
    `section top ${landed}px, ${steps} scroll positions seen`);

  // Click outside closes it
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.click('.menu-btn'); await settle(page);
  await page.mouse.click(5, 740); await settle(page); // the page gutter, below the panel
  s = await state(page);
  check('a click outside the menu closes it', s.expanded === 'false' && !s.menuShown && !s.locked);

  // Opening the site's dialog closes the menu first; its focus handling is unchanged
  await page.click('.menu-btn'); await settle(page);
  await page.click(opener); await settle(page);
  s = await state(page);
  const dlgOpen = await page.evaluate((d) => document.querySelector(d).open, dialog);
  check(`opening ${dialog} closes the menu`, dlgOpen && s.expanded === 'false' && !s.menuShown, `dialog open: ${dlgOpen}, aria-expanded ${s.expanded}`);
  await page.keyboard.press('Escape'); await settle(page);
  const returned = await page.evaluate(([d, o]) => !document.querySelector(d).open && document.activeElement === document.querySelector(o), [dialog, opener]);
  check(`closing ${dialog} still returns focus to its opener`, returned);

  // Resizing past the breakpoint closes it
  await page.click('.menu-btn'); await settle(page);
  await page.setViewportSize({ width: breakpoint, height: 760 }); await settle(page);
  s = await state(page);
  const wideBtn = await page.evaluate(() => getComputedStyle(document.querySelector('.menu-btn')).display);
  check(`resizing to ${breakpoint}px closes the menu and hides the button`, s.expanded === 'false' && !s.locked && wideBtn === 'none', `button display ${wideBtn}`);
  await page.close();

  // Which widths show the button. At and above the breakpoint every link shows.
  for (const width of [375, 768, breakpoint - 1, breakpoint, 1280]) {
    const pg = await browser.newPage({ viewport: { width, height: 800 } });
    watch(pg, `menu ${width}`);
    await pg.goto(base, { waitUntil: 'networkidle' });
    const r = await pg.evaluate(() => ({
      btn: getComputedStyle(document.querySelector('.menu-btn')).display !== 'none',
      links: [...document.querySelectorAll('#site-menu a')].filter((a) => a.getBoundingClientRect().width > 0 && getComputedStyle(a).visibility === 'visible').length,
    }));
    const wantBtn = width < breakpoint;
    check(`${width}px: ${wantBtn ? 'menu button shown, links collapsed' : 'no menu button, all links in the header'}`,
      r.btn === wantBtn && r.links === (wantBtn ? 0 : 4), `button ${r.btn ? 'shown' : 'hidden'}, ${r.links} links visible`);
    await pg.close();
  }

  // Reduced motion: no transition on the panel or the icon
  const rmCtx = await browser.newContext({ viewport: { width: 375, height: 760 }, reducedMotion: 'reduce' });
  const rm = await rmCtx.newPage();
  await rm.goto(base, { waitUntil: 'networkidle' });
  const durations = await rm.evaluate(() => [document.getElementById('site-menu'), document.querySelector('.menu-btn__icon span')]
    .map((el) => getComputedStyle(el).transitionDuration).join(' | '));
  check('prefers-reduced-motion turns the menu animation off', durations.split(/[ ,|]+/).every((d) => d === '0s'), durations);
  await rmCtx.close();

  // Without JavaScript every nav link stays in the header and no button shows
  const noJs = await browser.newContext({ viewport: { width: 375, height: 760 }, javaScriptEnabled: false });
  const nj = await noJs.newPage();
  await nj.goto(base);
  const r = await nj.evaluate(() => ({
    btn: getComputedStyle(document.querySelector('.menu-btn')).display,
    links: [...document.querySelectorAll('#site-menu a')].filter((a) => a.getBoundingClientRect().width > 0 && getComputedStyle(a).visibility === 'visible').length,
  }));
  check('without JavaScript: all links visible, no menu button', r.btn === 'none' && r.links === 4, `button display ${r.btn}, ${r.links} links visible`);
  await noJs.close();
};

module.exports.headerTabOrder = headerTabOrder;
