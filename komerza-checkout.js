(function () {
  'use strict';
  var links = window.LITHIUM_KOMERZA_CHECKOUTS || {};
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-komerza-plan]'));
  var status = document.getElementById('checkoutStatus');
  var ready = 0;

  buttons.forEach(function (button) {
    var url = links[button.getAttribute('data-komerza-plan')];
    try {
      var parsed = new URL(url || '');
      if (parsed.protocol !== 'https:') throw new Error('Checkout URLs must use HTTPS.');
      button.href = parsed.href;
      button.target = '_blank';
      button.rel = 'noopener noreferrer';
      button.removeAttribute('aria-disabled');
      button.textContent = button.getAttribute('data-komerza-label') || 'Continue to Komerza';
      ready += 1;
    } catch (error) {
      button.setAttribute('aria-disabled', 'true');
      button.addEventListener('click', function (event) {
        event.preventDefault();
        if (status) status.textContent = 'This plan’s Komerza checkout link has not been added yet.';
      });
    }
  });

  if (status && ready === buttons.length && buttons.length) {
    status.textContent = 'Checkout opens securely on Komerza. ';
    var details = document.createElement('span');
    details.append('1 PC per licence · see ');
    var terms = document.createElement('a');
    terms.href = 'terms.html';
    terms.textContent = 'Terms';
    details.append(terms, '.');
    status.append(details);
  }
})();
