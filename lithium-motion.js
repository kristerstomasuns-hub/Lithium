/* Lithium motion layer for the secondary pages. Load in <head> without defer
   so the entrance animations are armed before the first paint. */
(function () {
  'use strict';
  var root = document.documentElement;
  /* Motion stays on for everyone; the ambient drift is calmer when the
     visitor prefers reduced motion (see lithium-motion.css). */
  root.classList.add('lm');

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var doc = document;

    /* Ambient background */
    var aurora = doc.createElement('div');
    aurora.className = 'lm-aurora';
    aurora.setAttribute('aria-hidden', 'true');
    aurora.innerHTML = '<span></span><span></span>';
    doc.body.insertBefore(aurora, doc.body.firstChild);
    window.requestAnimationFrame(function () { aurora.classList.add('is-on'); });
    doc.addEventListener('visibilitychange', function () {
      root.classList.toggle('lm-paused', doc.hidden);
    });

    /* Cursor spotlight on the main panels (fine pointers only) */
    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
      Array.prototype.forEach.call(doc.querySelectorAll('.auth-panel, .docs-links, .dash-profile, .dash-card'), function (host) {
        var spot = doc.createElement('span');
        spot.className = 'lm-spot';
        spot.setAttribute('aria-hidden', 'true');
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        host.classList.add('lm-spot-host');
        host.insertBefore(spot, host.firstChild);
        var pending = null;
        host.addEventListener('pointermove', function (e) {
          if (pending) { pending = e; return; }
          pending = e;
          window.requestAnimationFrame(function () {
            var r = host.getBoundingClientRect();
            spot.style.setProperty('--mx', (pending.clientX - r.left) + 'px');
            spot.style.setProperty('--my', (pending.clientY - r.top) + 'px');
            pending = null;
          });
        });
      });
    }

    /* Scroll reveal for content below the fold */
    var candidates = doc.querySelectorAll('.dash-grid > *, .dash-card, .wrap > h2, .wrap > p, .wrap > ul');
    if ('IntersectionObserver' in window && candidates.length) {
      var vh = window.innerHeight;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var t = entry.target;
          t.classList.add('lm-show');
          t.classList.remove('lm-hide');
          setTimeout(function () { t.classList.remove('lm-show'); t.style.removeProperty('--lm-d'); }, 1200);
          io.unobserve(entry.target);
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
      var seen = [];
      Array.prototype.forEach.call(candidates, function (el) {
        if (seen.indexOf(el) !== -1) return;
        seen.push(el);
        if (el.getBoundingClientRect().top < vh * 0.95) return; // already on screen: leave it alone
        el.classList.add('lm-hide');
        var siblings = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
        el.style.setProperty('--lm-d', (Math.min(siblings, 3) * 0.06).toFixed(2) + 's');
        io.observe(el);
      });
    }

    /* Soft fade when leaving to another page on this site */
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) return;
      e.preventDefault();
      doc.body.classList.add('lm-leaving');
      setTimeout(function () { location.href = url.href; }, 200);
    });
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) doc.body.classList.remove('lm-leaving');
    });
  });
})();
