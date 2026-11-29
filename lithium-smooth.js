/* Lithium smooth scrolling (same feel as the home page).
   Mouse-wheel input eases toward its target; touch and keyboard stay native.
   window.lithiumScroll.to(y | () => y) glides to a position. */
(function () {
  'use strict';
  if (window.lithiumScroll) return;
  var doc = document;
  var fine = window.matchMedia && window.matchMedia('(pointer:fine)').matches;
  window.lithiumScroll = (function () {
    var target = window.scrollY, current = target, running = false, tween = null;
    var root = doc.documentElement;
    function maxY() { return root.scrollHeight - window.innerHeight; }
    function clamp(v) { return Math.max(0, Math.min(maxY(), v)); }
    function loop() {
      if (tween) {
        var t = Math.min(1, (performance.now() - tween.start) / tween.dur);
        var e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        if (tween.aim) tween.to = clamp(tween.aim());
        current = tween.from + (tween.to - tween.from) * e;
        if (t >= 1) { current = target = tween.to; tween = null; }
      } else {
        current += (target - current) * 0.11;
        if (Math.abs(target - current) < 0.4) current = target;
      }
      window.scrollTo(0, current);
      if (tween || current !== target) window.requestAnimationFrame(loop);
      else running = false;
    }
    function start() { if (!running) { running = true; window.requestAnimationFrame(loop); } }
    function scrollableParent(el) {
      while (el && el !== doc.body && el !== root) {
        var s = getComputedStyle(el);
        if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2) return el;
        el = el.parentElement;
      }
      return null;
    }
    function add(dy) {
      if (!running) { target = current = window.scrollY; }
      tween = null;
      target = clamp(target + dy);
      start();
    }
    if (fine) {
      window.addEventListener('wheel', function (e) {
        if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (doc.documentElement.classList.contains('nav-locked')) return;
        if (scrollableParent(e.target)) return;
        e.preventDefault();
        var dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
        add(dy);
      }, { passive: false });
    }
    /* Keyboard / scrollbar scrolling: stay in sync */
    window.addEventListener('scroll', function () { if (!running) { target = current = window.scrollY; } }, { passive: true });
    return {
      add: add,
      to: function (y) {
        var aim = typeof y === 'function' ? y : null;
        var from = window.scrollY, to = clamp(aim ? aim() : y), dist = Math.abs(to - from);
        if (dist < 2) return;
        target = to; current = from;
        tween = { from: from, to: to, aim: aim, start: performance.now(), dur: Math.min(1400, Math.max(550, dist * 0.45)) };
        start();
      }
    };
  })();
})();
