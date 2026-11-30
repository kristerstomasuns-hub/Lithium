/* Lithium light / dark switch. The saved choice is applied in each page's <head> before paint. */
(function () {
  var root = document.documentElement;
  var KEY = 'lithium-theme';

  function current() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }

  function apply(theme, animate) {
    if (animate) {
      /* Switch instantly: fading every colour at once looks muddy. */
      root.classList.add('theme-instant');
      clearTimeout(apply.t);
      apply.t = setTimeout(function () { root.classList.remove('theme-instant'); }, 50);
    }
    if (theme === 'light') root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    try { localStorage.setItem(KEY, theme); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f9f7f7' : '#090707');
    document.querySelectorAll('.theme-switch').forEach(function (b) {
      b.setAttribute('aria-checked', theme === 'light' ? 'true' : 'false');
      b.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    });
    window.dispatchEvent(new CustomEvent('lithium:theme', { detail: theme }));
  }

  function make() {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-switch';
    b.setAttribute('role', 'switch');
    b.innerHTML =
      '<span class="theme-switch__track" aria-hidden="true">' +
        '<svg class="theme-switch__i theme-switch__i--moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>' +
        '<svg class="theme-switch__i theme-switch__i--sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
        '<span class="theme-switch__knob"></span>' +
      '</span>';
    b.addEventListener('click', function () { apply(current() === 'light' ? 'dark' : 'light', true); });
    return b;
  }

  function init() {
    if (document.querySelector('.theme-switch')) return;
    document.body.appendChild(make());
    apply(current(), false);
  }

  /* No "#" in the address bar on any page. Sign-in data in the hash
     (#access_token, #error) is left alone until the sign-in code has read it. */
  function cleanHash() {
    if (!location.hash && !/#$/.test(location.href)) return;
    if (/access_token|refresh_token|error/.test(location.hash)) return;
    if (history.replaceState) history.replaceState(history.state, '', location.pathname + location.search);
  }
  window.addEventListener('load', function () { setTimeout(cleanHash, 0); });
  window.addEventListener('lithium:signed-in', function () { setTimeout(cleanHash, 0); });
  window.addEventListener('hashchange', function () { setTimeout(cleanHash, 0); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
