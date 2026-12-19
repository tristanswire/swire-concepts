/* Sundance Roofing Co. concept site: instant estimate and booking dialog. */
(function () {
  'use strict';

  /* Instant estimate
     Same math as the design file: roof area = (home sq ft / stories) x 1.25,
     priced per sq ft of roof, both ends rounded to the nearest $100. */
  var RATES = {
    shingle: [4.5, 6.5],
    class4: [6, 8.5],
    metal: [11, 15]
  };

  function roofArea(sqft, stories) {
    return Math.round((sqft / stories) * 1.25);
  }

  function money(n) {
    return '$' + (Math.round(n / 100) * 100).toLocaleString('en-US');
  }

  function estimate(sqft, stories, material) {
    var roof = roofArea(sqft, stories);
    var rate = RATES[material];
    return {
      roof: roof,
      low: money(roof * rate[0]),
      high: money(roof * rate[1])
    };
  }

  // Exposed for testing in the browser console.
  window.sundanceEstimate = estimate;

  var state = { sqft: 2200, stories: 1, material: 'class4' };
  var slider = document.getElementById('sqft');

  function out(name) {
    return document.querySelector('[data-out="' + name + '"]');
  }

  function render() {
    var result = estimate(state.sqft, state.stories, state.material);
    var sqftLabel = state.sqft.toLocaleString('en-US');
    out('sqft').textContent = sqftLabel;
    out('roof').textContent = result.roof.toLocaleString('en-US');
    out('low').textContent = result.low;
    out('high').textContent = result.high;
    slider.setAttribute('aria-valuetext', sqftLabel + ' sq ft');

    document.querySelectorAll('[data-stories]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.stories) === state.stories));
    });
    document.querySelectorAll('[data-material]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.material === state.material));
    });
  }

  if (slider) {
    state.sqft = Number(slider.value) || state.sqft;
    slider.addEventListener('input', function () {
      state.sqft = Number(slider.value);
      render();
    });

    document.querySelectorAll('[data-stories]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.stories = Number(btn.dataset.stories);
        render();
      });
    });
    document.querySelectorAll('[data-material]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.material = btn.dataset.material;
        render();
      });
    });

    render();
  }

  /* Booking dialog
     Native <dialog> with showModal() gives a focus trap, Escape to close
     and an inert page behind it. Nothing is sent anywhere. */
  var dialog = document.getElementById('book-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  var form = document.getElementById('book-form');
  var success = document.getElementById('book-success');
  var successMsg = document.getElementById('success-msg');
  var errorMsg = document.getElementById('form-error');
  var opener = null;

  function resetDialog() {
    form.reset();
    form.hidden = false;
    success.hidden = true;
    errorMsg.hidden = true;
    form.querySelectorAll('[aria-invalid]').forEach(function (el) {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }

  function openDialog(event) {
    opener = event.currentTarget;
    resetDialog();
    dialog.showModal();
    document.getElementById('f-name').focus();
  }

  document.querySelectorAll('[data-book]').forEach(function (btn) {
    btn.addEventListener('click', openDialog);
  });

  dialog.querySelectorAll('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () { dialog.close(); });
  });

  // Close when the backdrop (the dialog element itself) is clicked.
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', function () {
    // The browser usually restores focus itself. Only step in if focus was
    // left on the page body or inside the closed dialog, so a late close
    // event never pulls focus away from wherever the user has moved on to.
    var active = document.activeElement;
    var focusLost = !active || active === document.body || dialog.contains(active);
    if (opener && focusLost && document.body.contains(opener)) opener.focus();
    opener = null;
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var firstInvalid = null;
    form.querySelectorAll('input, select').forEach(function (el) {
      var valid = el.value.trim() !== '' && el.checkValidity();
      if (valid) {
        el.removeAttribute('aria-invalid');
        el.removeAttribute('aria-describedby');
      } else {
        el.setAttribute('aria-invalid', 'true');
        el.setAttribute('aria-describedby', 'form-error');
        if (!firstInvalid) firstInvalid = el;
      }
    });

    if (firstInvalid) {
      errorMsg.hidden = false;
      firstInvalid.focus();
      return;
    }

    // Concept site: show the success state, send nothing.
    form.hidden = true;
    success.hidden = false;
    successMsg.focus();
  });
})();
