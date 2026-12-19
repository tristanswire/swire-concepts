/* Low Water Coffee Roasters concept site: bag, subscription builder and
   newsletter form. Nothing is sent anywhere. */
(function () {
  'use strict';

  var CONCEPT_ORDER = 'This is a concept site, so nothing was ordered. Low Water Coffee Roasters is a fictional company.';

  var COFFEES = {
    crossing: { name: 'Crossing', price: 18 },
    clearfork: { name: 'Clear Fork', price: 22 },
    slowwater: { name: 'Slow Water', price: 19 }
  };
  var SIZES = { small: { label: '12 oz', mult: 1 }, large: { label: '2 lb', mult: 2.4 } };
  var FREQS = { two: 'Every 2 weeks', four: 'Every 4 weeks' };

  function money(n) {
    return '$' + n.toFixed(2);
  }

  /* Subscription price
     Same math as the design file: base price x size multiplier (2.4 for
     2 lb), then 10% off. Frequency does not change the price. */
  function subscription(coffee, size) {
    var full = COFFEES[coffee].price * SIZES[size].mult;
    return { full: money(full), price: money(full * 0.9) };
  }

  // Exposed for testing in the browser console.
  window.lowWaterSubscription = subscription;

  /* Bag */
  var bag = {}; // id -> quantity
  var bagBtn = document.getElementById('bag-btn');
  var drawer = document.getElementById('bag');
  var itemsEl = document.getElementById('bag-items');
  var emptyEl = document.getElementById('bag-empty');
  var footEl = document.getElementById('bag-foot');
  var subtotalEl = document.getElementById('bag-subtotal');
  var checkoutNote = document.getElementById('checkout-note');
  var toast = document.getElementById('toast');
  var toastTimer = null;

  function bagCount() {
    return Object.keys(bag).reduce(function (n, id) { return n + bag[id]; }, 0);
  }

  function renderBag() {
    var count = bagCount();
    document.querySelectorAll('[data-bag-count]').forEach(function (el) { el.textContent = count; });
    bagBtn.setAttribute('aria-label', 'Bag, ' + count + (count === 1 ? ' item' : ' items'));

    itemsEl.textContent = '';
    var subtotal = 0;
    Object.keys(bag).forEach(function (id) {
      var qty = bag[id];
      var coffee = COFFEES[id];
      var line = coffee.price * qty;
      subtotal += line;
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.className = 'drawer__item-name';
      name.textContent = coffee.name;
      var total = document.createElement('span');
      total.className = 'drawer__item-total';
      total.textContent = money(line);
      var meta = document.createElement('span');
      meta.className = 'drawer__item-meta';
      meta.textContent = 'Qty ' + qty + ', 12 oz, ' + money(coffee.price) + ' each';
      li.append(name, total, meta);
      itemsEl.appendChild(li);
    });
    subtotalEl.textContent = money(subtotal);
    emptyEl.hidden = count > 0;
    footEl.hidden = count === 0;
  }

  function showToast(message) {
    // Clear first so the same message is announced again on repeat adds.
    toast.textContent = '';
    window.clearTimeout(toastTimer);
    window.setTimeout(function () { toast.textContent = message; }, 50);
    toastTimer = window.setTimeout(function () { toast.textContent = ''; }, 3500);
  }

  document.querySelectorAll('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.dataset.add;
      bag[id] = (bag[id] || 0) + 1;
      renderBag();
      var count = bagCount();
      showToast(COFFEES[id].name + ' added to your bag. Bag: ' + count + (count === 1 ? ' item.' : ' items.'));
    });
  });

  /* Drawer: a native modal <dialog>, so focus is trapped, Escape closes it
     and the page behind is inert. */
  var opener = null;
  if (drawer && typeof drawer.showModal === 'function') {
    bagBtn.addEventListener('click', function () {
      opener = bagBtn;
      checkoutNote.textContent = '';
      renderBag();
      drawer.showModal();
      drawer.querySelector('.drawer__close').focus();
    });
    drawer.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { drawer.close(); });
    });
    drawer.addEventListener('click', function (event) {
      if (event.target === drawer) drawer.close();
    });
    drawer.addEventListener('close', function () {
      // The browser usually restores focus itself. Only step in if focus was
      // left on the page body or inside the closed drawer, so a late close
      // event never pulls focus away from wherever the user has moved on to.
      var active = document.activeElement;
      if (opener && (!active || active === document.body || drawer.contains(active))) opener.focus();
      opener = null;
    });
  }

  document.getElementById('checkout').addEventListener('click', function () {
    checkoutNote.textContent = CONCEPT_ORDER;
  });

  /* Subscription builder */
  var sub = { coffee: 'crossing', size: 'small', freq: 'two' };
  var subNote = document.getElementById('sub-note');

  function subOut(name) {
    return document.querySelector('[data-sub="' + name + '"]');
  }

  function renderSub() {
    var result = subscription(sub.coffee, sub.size);
    subOut('name').textContent = COFFEES[sub.coffee].name;
    subOut('size').textContent = SIZES[sub.size].label;
    subOut('freq').textContent = FREQS[sub.freq].toLowerCase();
    subOut('price').textContent = result.price;
    subOut('full').textContent = result.full;
    [['coffee', 'data-sub-coffee'], ['size', 'data-sub-size'], ['freq', 'data-sub-freq']].forEach(function (pair) {
      document.querySelectorAll('[' + pair[1] + ']').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute(pair[1]) === sub[pair[0]]));
      });
    });
  }

  [['coffee', 'data-sub-coffee'], ['size', 'data-sub-size'], ['freq', 'data-sub-freq']].forEach(function (pair) {
    document.querySelectorAll('[' + pair[1] + ']').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sub[pair[0]] = btn.getAttribute(pair[1]);
        subNote.textContent = '';
        renderSub();
      });
    });
  });

  document.getElementById('sub-start').addEventListener('click', function () {
    subNote.textContent = CONCEPT_ORDER;
  });

  renderSub();
  renderBag();

  /* Newsletter */
  var form = document.getElementById('signup');
  var email = document.getElementById('email');
  var emailError = document.getElementById('email-error');
  var done = document.getElementById('signup-done');

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (email.value.trim() === '' || !email.checkValidity()) {
      email.setAttribute('aria-invalid', 'true');
      email.setAttribute('aria-describedby', 'email-error');
      emailError.hidden = false;
      email.focus();
      return;
    }
    // Concept site: show the success state, save nothing.
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });
  email.addEventListener('input', function () {
    if (email.getAttribute('aria-invalid') && email.checkValidity()) {
      email.removeAttribute('aria-invalid');
      email.removeAttribute('aria-describedby');
      emailError.hidden = true;
    }
  });
})();
