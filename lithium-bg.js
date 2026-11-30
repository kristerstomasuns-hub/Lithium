/* Lithium background: slow indigo/blue particle network behind the page. */
(function () {
  if (window.__lithiumBg) return;
  window.__lithiumBg = true;

  var canvas = document.createElement('canvas');
  canvas.className = 'lbg';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:opacity 1.2s ease';
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0, pts = [], LINK = 130, LINK2 = LINK * LINK;
  var mouse = { x: -9999, y: -9999, on: false };
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var speed = calm ? 0.35 : 1;
  var running = true, raf = 0, last = 0, scrollY = window.scrollY, drift = 0;

  // indigo -> blue -> violet
  var DARK = [[244, 62, 80], [247, 59, 78], [247, 59, 78], [247, 59, 78]];
  var LIGHT = [[229, 70, 86], [235, 37, 57], [220, 37, 56], [220, 38, 56]];
  var COLORS = DARK, light = false, A = 1;
  function theme() {
    light = document.documentElement.getAttribute('data-theme') === 'light';
    COLORS = light ? LIGHT : DARK; A = light ? 1.15 : 1;
    for (var i = 0; i < pts.length; i++) pts[i].c = COLORS[i % COLORS.length];
  }
  window.addEventListener('lithium:theme', theme);

  function size() {
    // Measure the canvas itself: innerWidth includes the scrollbar, the canvas doesn't,
    // which stretched the drawing and put the mouse effect a little off the pointer.
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width || document.documentElement.clientWidth); H = Math.max(1, r.height || document.documentElement.clientHeight);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    LINK = W < 640 ? 100 : 130; LINK2 = LINK * LINK;
    var target = Math.max(24, Math.min(90, Math.round(W * H / 17000)));
    while (pts.length < target) pts.push(make(Math.random() * W, Math.random() * H));
    if (pts.length > target) pts.length = target;
  }

  function make(x, y) {
    var a = Math.random() * Math.PI * 2, v = 0.08 + Math.random() * 0.18;
    return { x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.8 + Math.random() * 1.1, c: COLORS[(Math.random() * COLORS.length) | 0] };
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    var dt = Math.min(48, now - (last || now)) / 16.67; last = now;

    // scroll gives a gentle parallax drift
    var sy = window.scrollY, ds = sy - scrollY; scrollY = sy;
    drift = drift * 0.9 + ds * 0.012;

    ctx.clearRect(0, 0, W, H);
    var i, j, p, q, dx, dy, d2, k;

    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      p.x += p.vx * dt * speed;
      p.y += (p.vy * speed - drift) * dt;
      if (mouse.on) {
        dx = mouse.x - p.x; dy = mouse.y - p.y; d2 = dx * dx + dy * dy;
        if (d2 < 32000 && d2 > 1) { k = 0.006 * dt; p.x += dx * k * 0.15; p.y += dy * k * 0.15; }
      }
      if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
      if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
    }

    ctx.lineWidth = 1;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      for (j = i + 1; j < pts.length; j++) {
        q = pts[j]; dx = p.x - q.x; dy = p.y - q.y; d2 = dx * dx + dy * dy;
        if (d2 < LINK2) {
          k = 1 - Math.sqrt(d2) / LINK;
          ctx.strokeStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',' + (k * 0.176 * A).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
      if (mouse.on) {
        dx = p.x - mouse.x; dy = p.y - mouse.y; d2 = dx * dx + dy * dy;
        if (d2 < 32000) {
          k = 1 - Math.sqrt(d2) / 179;
          ctx.strokeStyle = (light ? 'rgba(229,70,86,' : 'rgba(247,59,78,') + (k * 0.308 * A).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
    }
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      ctx.fillStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',' + (light ? '.5' : '.605') + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  function start() { if (!raf && running) { last = 0; raf = requestAnimationFrame(frame); } }

  function init() {
    document.body.insertBefore(canvas, document.body.firstChild);
    size();
    theme();
    var heroOnly = document.body.hasAttribute('data-bg-hero');
    var level = function () { return heroOnly ? Math.max(0.15, 1 - window.scrollY / (window.innerHeight * 0.9)) : 1; };
    requestAnimationFrame(function () { canvas.style.opacity = String(level()); });
    if (heroOnly) {
      setTimeout(function () { canvas.style.transition = 'opacity .15s linear'; }, 1300);
      window.addEventListener('scroll', function () { canvas.style.opacity = String(level()); }, { passive: true });
    }
    start();
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(size, 150); }, { passive: true });
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true;
      if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) size();
    }, { passive: true });
    document.addEventListener('pointerleave', function () { mouse.on = false; });
    window.addEventListener('blur', function () { mouse.on = false; });
    document.addEventListener('visibilitychange', function () {
      running = !document.hidden;
      if (running) start(); else { cancelAnimationFrame(raf); raf = 0; }
    });
  }

  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
