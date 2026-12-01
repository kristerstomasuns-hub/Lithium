/* Account page: live plan status, key redemption and Discord role retry.
   Waits for lithium-auth.js to finish signing in, then uses its client. */
(function () {
  'use strict';

  var PLAN_NAMES = { starter: 'Starter', pro: 'Pro', lifetime: 'Lifetime', free: 'Free' };
  var DISCORD_INVITE = 'https://discord.gg/projectlithium';
  var $ = function (id) { return document.getElementById(id); };

  var form = $('redeemForm');
  var input = $('redeemInput');
  var button = $('redeemButton');
  var msg = $('redeemMsg');
  var auth = null;

  function formatDate(value) {
    return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function setPlanIco(plan) {
    var el = document.getElementById('planIco');
    if (!el) return;
    var ok = ['free', 'starter', 'pro', 'lifetime'].indexOf(plan) >= 0;
    el.hidden = !ok;
    if (ok) el.src = 'images/plan-' + plan + '.svg';
  }
  function daysLeft(value) {
    return Math.max(0, Math.ceil((new Date(value) - Date.now()) / 86400000));
  }

  function say(html, kind) {
    msg.innerHTML = html;
    msg.dataset.kind = kind || '';
    msg.hidden = !html;
  }

  /* ---------------- Plan + role status ---------------- */
  var lastEnt = null, entLoaded = false;
  var keyInfo = { unused: [], history: [], loaded: false };

  function render(ent) {
    lastEnt = ent || null; entLoaded = true;
    var active = ent && (!ent.expires_at || new Date(ent.expires_at) > new Date());
    buyNotice(active ? ent : null);
    renderPlanBar(active ? ent : null);
    var hp = $('heroPlan');
    if (hp) {
      hp.replaceChildren();
      if (!active) hp.textContent = 'No plan yet';
      else {
        var nb = document.createElement('b'); nb.textContent = PLAN_NAMES[ent.plan] || ent.plan;
        var left = ent.expires_at ? daysLeft(ent.expires_at) : null;
        hp.append(nb, left === null ? ' · never expires' : ent.plan === 'free'
          ? ' · ends ' + new Date(ent.expires_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
          : ' · ' + left + (left === 1 ? ' day' : ' days') + ' left');
      }
    }
    renderSetup();
    renderCurKey();
    $('planDot').className = 'dot ' + (active ? 'dot--ok' : 'dot--off');
    $('roleDot').className = 'dot ' + (active && ent.role_synced ? 'dot--ok' : 'dot--off');

    var tp = $('tilePlan'), tl = $('tileLeft');
    if (tp) tp.textContent = active ? (PLAN_NAMES[ent.plan] || ent.plan) : 'None';
    if (tl) {
      if (!active) tl.textContent = '—';
      else if (!ent.expires_at) tl.textContent = 'Forever';
      else if (ent.plan === 'free') tl.textContent = Math.max(1, Math.round((new Date(ent.expires_at) - new Date()) / 3600000)) + ' h';
      else { var dl = daysLeft(ent.expires_at); tl.textContent = dl + (dl === 1 ? ' day' : ' days'); }
    }
    if (!active) {
      renderDevice(null);
      $('planValue').textContent = 'No plan';
      setPlanIco(null);
      $('planSub').innerHTML = '<span class="plan-btns"><a class="mini-btn" href="/#pricing">Choose a plan <span aria-hidden="true">→</span></a>' +
        '<a class="mini-btn mini-btn--ghost" href="#redeem" data-to-redeem>Redeem a key</a></span>';
      $('roleValue').textContent = 'None';
      $('roleSub').textContent = 'Comes with your plan';
      return;
    }

    $('planValue').textContent = PLAN_NAMES[ent.plan] || ent.plan;
    setPlanIco(ent.plan);
    if (ent.expires_at) {
      var left = daysLeft(ent.expires_at);
      $('planSub').textContent = 'Ends ' + formatDate(ent.expires_at) + ' · ' + left + (left === 1 ? ' day' : ' days') + ' left';
    } else {
      $('planSub').textContent = 'Never expires';
    }

    if (ent.plan === 'free') {
      $('roleDot').className = 'dot dot--off';
      $('roleValue').textContent = 'None';
      $('roleSub').innerHTML = 'Free has no role. <a class="sub-link" href="/#pricing">Upgrade</a> to get one.';
    } else if (ent.role_synced) {
      var tag = document.createElement('span');
      tag.className = 'role-tag role-tag--' + ent.plan;
      var ico = document.createElement('img');
      ico.src = 'images/plan-' + ent.plan + '.svg'; ico.alt = ''; ico.width = 22; ico.height = 22;
      tag.append(ico, PLAN_NAMES[ent.plan] || ent.plan);
      $('roleValue').replaceChildren(tag);
      $('roleSub').textContent = 'Given in our Discord';
    } else {
      $('roleValue').textContent = 'Pending';
      $('roleSub').innerHTML = 'Join <a class="sub-link" href="' + DISCORD_INVITE + '" target="_blank" rel="noopener">our Discord</a>, then <button class="sub-link" type="button" id="roleRetry">check again</button>.';
      $('roleRetry').addEventListener('click', syncRole);
    }

    renderDevice(ent);

  }

  /* ---------------- "You already have it" in the checkout popup ---------------- */
  var buyNoticeDone = false;
  function buyNotice(cur) {
    if (buyNoticeDone) return;
    var sel = (new URLSearchParams(location.search).get('plan') || '').toLowerCase();
    var card = $('buyCard');
    if (!card || !/^(free|starter|pro|lifetime)$/.test(sel)) return;
    if (new URLSearchParams(location.search).get('purchased')) return;
    buyNoticeDone = true;
    var have = cur ? cur.plan : null;
    var haveName = have ? (PLAN_NAMES[have] || have) : '';
    var until = cur && cur.expires_at
      ? (have === 'free'
        ? 'until ' + new Date(cur.expires_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        : 'until ' + formatDate(cur.expires_at))
      : 'forever';


    var note = $('buyNote'), email = $('buyEmail');
    var open = function () { card.classList.add('is-on'); document.body.classList.add('buy-open'); };
    var gotIt = function (label, href) {
      var old = $('buyButton'), btn = old.cloneNode(false);
      btn.removeAttribute('aria-disabled');
      btn.textContent = label;
      btn.addEventListener('click', function () {
        if (href) location.href = href; else if (window.lithiumCloseBuy) window.lithiumCloseBuy();
      });
      old.replaceWith(btn);
      if (email) email.hidden = true;
      var fine = card.querySelector('.buy__fine'); if (fine) fine.hidden = true;
    };
    var say = function (title, html) {
      $('buyTitle').textContent = title;
      note.innerHTML = html;
      note.hidden = false;
    };

    if (sel === 'free') {
      if (!have) {
        /* No plan yet: explain the free key, then Continue to the checkpoints */
        say('Free plan', 'Finish one short checkpoint and get <b>24 hours</b> of Lithium. No payment, no card.');
        gotIt('Continue', '/free');
        $('buyPrice').textContent = '$0 · 24 hours';
        var fine = card.querySelector('.buy__fine');
        if (fine) { fine.hidden = false; fine.textContent = 'You can renew it the same way when it runs out'; }
        var change = card.querySelector('.buy__change'); if (change) change.hidden = false;
        open();
        return;
      }
      if (have === 'free') {
        say('You already have a free key', 'Your free key is active <b>' + until + '</b>. You can get a new one when it runs out. Upgrade to skip the checkpoints.');
        gotIt('See paid plans', '/#pricing');
      } else {
        say('You already have ' + haveName, (have === 'lifetime' ? 'Your <b>Lifetime</b> plan never expires' : 'Your <b>' + haveName + '</b> plan is active <b>' + until + '</b>') + ', so you don’t need a free key.');
        gotIt('Got it');
      }
      $('buyPrice').textContent = 'Free · 24 hours';
      open();
      return;
    }
    if (have === 'lifetime') {
      say('You already have Lifetime', 'Your <b>Lifetime</b> plan never expires, so there’s nothing to buy.');
      gotIt('Got it');
    } else if (have === sel) {
      var adds = { starter: '7 days', pro: '30 days' }[sel];
      note.innerHTML = 'You already have <b>' + haveName + '</b> ' + until + '. Buying again adds <b>' + adds + '</b> on top.';
      note.hidden = false;
    }
  }

  /* ---------------- Activity heatmap ----------------
     Shown on Overview once Getting started is finished.
     Data: one row per day the app was used. Wire the app to fill it, then
     either a table/RPC "my_activity" returning [{ day: 'YYYY-MM-DD', count }]
     or set window.LITHIUM_ACTIVITY to the same array before this loads.
     "count" can be launches, scripts run or minutes, whatever the app sends. */
  var activityData = null, activityMode = 'daily', activityLoaded = false;

  function showActivity(on) {
    var card = $('activity');
    if (!card) return;
    card.hidden = !on;
    if (on && !activityLoaded) { activityLoaded = true; loadActivity(); }
  }

  function loadActivity() {
    var done = function (rows) {
      activityData = {};
      (rows || []).forEach(function (r) {
        var d = String(r.day || r.date || '').slice(0, 10);
        if (d) activityData[d] = (activityData[d] || 0) + (Number(r.count) || 0);
      });
      renderActivity();
    };
    if (Array.isArray(window.LITHIUM_ACTIVITY)) { done(window.LITHIUM_ACTIVITY); return; }
    if (!auth) { done([]); return; }
    auth.client.rpc('my_activity').then(function (r) {
      done(r.error ? [] : r.data);
    }, function () { done([]); });
  }

  function isoDay(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function renderActivity() {
    var grid = $('activityGrid'), months = $('activityMonths');
    if (!grid || !activityData) return;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    // 53 weeks, columns start on Sunday
    var start = new Date(today); start.setDate(start.getDate() - 364 - start.getDay());
    var days = [];
    for (var d = new Date(start); d <= today || d.getDay() !== 0; d.setDate(d.getDate() + 1)) {
      days.push({ date: new Date(d), key: isoDay(d), future: d > today, v: activityData[isoDay(d)] || 0 });
    }
    // values per mode
    var vals;
    if (activityMode === 'weekly') {
      vals = days.map(function (x, i) {
        var w = Math.floor(i / 7) * 7, sum = 0;
        for (var j = w; j < w + 7 && j < days.length; j++) sum += days[j].future ? 0 : days[j].v;
        return sum;
      });
    } else if (activityMode === 'cumulative') {
      var run = 0;
      vals = days.map(function (x) { if (!x.future) run += x.v; return x.future ? 0 : run; });
    } else {
      vals = days.map(function (x) { return x.v; });
    }
    var max = Math.max.apply(null, vals.concat([0]));
    var level = function (v) {
      if (!v || !max) return 0;
      var r = v / max;
      return r > .75 ? 4 : r > .5 ? 3 : r > .25 ? 2 : 1;
    };
    grid.replaceChildren();
    months.replaceChildren();
    var lastMonth = -1;
    days.forEach(function (x, i) {
      var cell = document.createElement('i');
      if (x.future) cell.className = 'is-future';
      else cell.setAttribute('data-l', level(vals[i]));
      cell.title = x.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ': ' + (x.v || 0);
      grid.append(cell);
      if (x.date.getDay() === 0 && x.date.getMonth() !== lastMonth && x.date.getDate() <= 7) {
        lastMonth = x.date.getMonth();
        var m = document.createElement('span');
        m.textContent = x.date.toLocaleDateString(undefined, { month: 'short' });
        m.style.left = (Math.floor(i / 7) * 14) + 'px';
        months.append(m);
      }
    });
    months.style.width = (Math.ceil(days.length / 7) * 14) + 'px';
    var total = 0, active = 0;
    Object.keys(activityData).forEach(function (k) { total += activityData[k]; if (activityData[k] > 0) active++; });
    $('activityTotal').textContent = active
      ? 'Used Lithium on ' + active + (active === 1 ? ' day' : ' days') + ' this year'
      : 'No activity yet. Open Lithium and it shows up here.';
    var sc = grid.parentElement; sc.scrollLeft = sc.scrollWidth;
  }

  document.querySelectorAll('.activity__mode').forEach(function (b) {
    b.addEventListener('click', function () {
      activityMode = b.getAttribute('data-mode');
      document.querySelectorAll('.activity__mode').forEach(function (o) {
        var on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderActivity();
    });
  });

  /* ---------------- Time left + Extend ---------------- */
  function renderPlanBar(ent) {
    var bar = $('planBar'), fill = $('planBarFill'), ext = $('planExtend');
    if (!bar) return;
    if (!ent || !ent.expires_at) { bar.hidden = true; ext.hidden = true; return; }
    var end = new Date(ent.expires_at).getTime();
    var startAt = ent.starts_at ? new Date(ent.starts_at).getTime() : end - 30 * 86400000;
    var total = Math.max(1, end - startAt), left = Math.max(0, end - Date.now());
    var pct = Math.max(2, Math.min(100, left / total * 100));
    bar.hidden = false;
    bar.classList.toggle('is-low', left < 3 * 86400000);
    requestAnimationFrame(function () { fill.style.width = pct.toFixed(1) + '%'; });
    ext.hidden = false;
    ext.replaceChildren();
    var a = document.createElement('a');
    a.className = 'mini-btn';
    var note = document.createElement('span');
    if (ent.plan === 'free') {
      a.href = '/free';
      a.textContent = 'New free key';
      var up = document.createElement('a');
      up.className = 'plan-upgrade';
      up.href = '/#pricing';
      up.innerHTML = 'Upgrade <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
      ext.append(a, up);
      return;
    }
    a.href = '/dashboard?plan=' + encodeURIComponent(ent.plan);
    a.textContent = 'Extend';
    note.textContent = 'Extra time adds on top';
    ext.append(a, note);
  }

  /* ---------------- Current key (under Discord role) ---------------- */
  function renderCurKey() {
    var box = $('curKey');
    if (!box) return;
    var ent = lastEnt;
    var active = ent && (!ent.expires_at || new Date(ent.expires_at) > new Date());
    var latest = keyInfo.history[0];
    if (!active || !latest) { box.hidden = true; return; }
    box.hidden = false;
    $('curKeyText').textContent = maskKey(latest.key);
    box.dataset.key = latest.key;
  }
  var curCopy = $('curKeyCopy');
  if (curCopy) curCopy.addEventListener('click', function () {
    var key = $('curKey').dataset.key;
    if (!key) return;
    var done = function () {
      curCopy.classList.add('is-done');
      curCopy.title = 'Copied';
      setTimeout(function () { curCopy.classList.remove('is-done'); curCopy.title = 'Copy key'; }, 1600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(key).then(done, function () { window.prompt('Your key:', key); });
    else window.prompt('Your key:', key);
  });

  /* Links that jump to a section on this page (no #hash in the address bar) */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-scroll-to]');
    if (!a) return;
    var target = $(a.getAttribute('data-scroll-to'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ block: 'center' });
  });

  /* "Redeem a key" buttons: glide down to the redeem box and focus it */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-to-redeem]');
    if (!a) return;
    e.preventDefault();
    var box = $('redeem');
    var aim = function () { var r = box.getBoundingClientRect(); return r.top + window.scrollY - (window.innerHeight - r.height) / 2; };
    box.scrollIntoView({ block: 'center' });
    setTimeout(function () {
      try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
      box.classList.remove('is-flash'); void box.offsetWidth; box.classList.add('is-flash');
    }, 30);
  });

  /* ---------------- Setup checklist ---------------- */
  function renderSetup() {
    var card = $('setup');
    if (!card || !entLoaded) return;
    var ent = lastEnt;
    var active = ent && (!ent.expires_at || new Date(ent.expires_at) > new Date());
    // Only a current plan or an unused key counts; old, expired redemptions don't.
    var hasKey = active || keyInfo.unused.length > 0;
    var steps = [
      { done: hasKey, title: 'Get a plan', text: 'Pick a plan and check out. Your key arrives in your Discord DMs.', href: '/#pricing', cta: 'See plans' },
      { done: !!active, title: 'Redeem your key', text: 'Paste it under Subscription → Redeem a key.', href: '#redeem', cta: 'Redeem', redeem: true },
      { done: !!(ent && ent.hwid_bound_at), title: 'Download Lithium', text: 'Get the Windows app from the Executor tab.', href: '#downloads', cta: 'Download', scroll: 'downloads' },
      { done: !!(ent && ent.hwid_bound_at), title: 'Link your PC', text: 'Open Lithium and sign in with Discord. It locks to that PC.' }
    ];
    var done = steps.filter(function (s) { return s.done; }).length;
    showActivity(done === steps.length);
    if (done === steps.length) { card.hidden = true; return; }
    card.hidden = false;
    $('setupCount').textContent = done + ' of ' + steps.length + ' done';
    $('setupBar').style.width = (done / steps.length * 100) + '%';
    var list = $('setupList');
    list.replaceChildren();
    var nextShown = false;
    steps.forEach(function (s) {
      var li = document.createElement('li');
      li.className = 'setup__step' + (s.done ? ' is-done' : '');
      var mark = document.createElement('span'); mark.className = 'setup__mark'; mark.setAttribute('aria-hidden', 'true');
      var body = document.createElement('span'); body.className = 'setup__body';
      var b = document.createElement('b'); b.textContent = s.title;
      body.append(b);
      if (!s.done) {
        var p = document.createElement('span'); p.textContent = s.text; body.append(p);
      }
      li.append(mark, body);
      if (!s.done && s.href && !nextShown) {
        var a = document.createElement('a');
        a.className = 'mini-btn'; a.href = s.href; a.textContent = s.cta;
        if (s.ext) { a.target = '_blank'; a.rel = 'noopener'; }
        if (s.redeem) a.setAttribute('data-to-redeem', '');
        if (s.scroll) a.setAttribute('data-scroll-to', s.scroll);
        li.append(a);
      }
      if (!s.done) { if (!nextShown) li.classList.add('is-next'); nextShown = true; }
      li.setAttribute('aria-label', s.title + (s.done ? ' (done)' : ''));
      list.append(li);
    });
  }

  /* ---------------- Your keys: unused + history ---------------- */
  function maskKey(key) {
    var parts = String(key).split('-');
    return parts.length === 5 ? 'LITH-•••••-•••••-•••••-' + parts[4] : key;
  }

  function planIcon(plan) {
    var img = document.createElement('img');
    img.src = 'images/plan-' + (PLAN_NAMES[plan] ? plan : 'pro') + '.svg';
    img.alt = ''; img.width = 32; img.height = 32; img.className = 'keys__ico';
    return img;
  }

  function keyRow(plan, key, sub) {
    var li = document.createElement('li');
    li.className = 'keys__row';
    var text = document.createElement('span'); text.className = 'keys__text';
    var b = document.createElement('b'); b.textContent = PLAN_NAMES[plan] || plan;
    var code = document.createElement('code'); code.textContent = maskKey(key);
    var small = document.createElement('small'); small.textContent = sub;
    text.append(b, code, small);
    li.append(planIcon(plan), text);
    return li;
  }

  function renderKeys() {
    var card = $('keysCard');
    if (!card) return;
    var unused = keyInfo.unused, hist = keyInfo.history;
    card.hidden = !unused.length && !hist.length;
    if ($('keysEmpty')) $('keysEmpty').hidden = !card.hidden;
    if ($('tileKeys')) $('tileKeys').textContent = String(hist.length);
    $('unusedWrap').hidden = !unused.length;
    $('historyWrap').hidden = !hist.length;

    var ul = $('unusedList'); ul.replaceChildren();
    unused.forEach(function (k) {
      var li = keyRow(k.plan, k.key, 'Bought ' + formatDate(k.created_at));
      li.classList.add('is-unused');
      var acts = document.createElement('span'); acts.className = 'keys__acts';
      var redeemBtn = document.createElement('button');
      redeemBtn.type = 'button'; redeemBtn.className = 'mini-btn'; redeemBtn.textContent = 'Redeem';
      redeemBtn.addEventListener('click', function () {
        input.value = k.key; refresh();
        var rb = $('redeem');
        rb.scrollIntoView({ block: 'center' });
        if (!button.disabled) form.requestSubmit ? form.requestSubmit() : button.click();
      });
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button'; copyBtn.className = 'copy'; copyBtn.textContent = 'Copy to gift';
      copyBtn.addEventListener('click', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(k.key) : Promise.reject()).then(function () {
          copyBtn.textContent = 'Copied';
        }, function () { copyBtn.textContent = k.key; }).then(function () {
          setTimeout(function () { copyBtn.textContent = 'Copy to gift'; }, 1800);
        });
      });
      acts.append(copyBtn, redeemBtn);
      li.append(acts);
      ul.append(li);
    });

    var hl = $('historyList'); hl.replaceChildren();
    hist.forEach(function (r) {
      var sub = 'Redeemed ' + formatDate(r.redeemed_at) + (r.plan === 'lifetime' ? ' · never expires' : r.expires_at ? ' · plan ran to ' + formatDate(r.expires_at) : '');
      hl.append(keyRow(r.plan, r.key, sub));
    });
  }

  function loadKeys() {
    if (!auth) return;
    var c = auth.client;
    Promise.all([
      c.rpc('my_unused_keys').then(function (r) { if (r.error) console.warn('[Lithium] my_unused_keys:', r.error.message); return r.data || []; }),
      c.from('redemptions').select('key, plan, redeemed_at, expires_at').order('redeemed_at', { ascending: false }).limit(10)
        .then(function (r) { if (r.error) console.warn('[Lithium] redemptions:', r.error.message); return r.data || []; })
    ]).then(function (res) {
      keyInfo = { unused: res[0], history: res[1], loaded: true };
      renderKeys();
      renderSetup();
      renderCurKey();
    });
  }

  /* ---------------- Device lock (HWID) ---------------- */
  var HWID_COOLDOWN_MS = 3 * 86400000;
  var hwidTimer = null, confirmTimer = null;

  function ago(value) {
    var s = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
    if (s < 90) return 'Just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? ' day ago' : ' days ago');
    return formatDate(value);
  }

  function untilText(ms) {
    var d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.ceil(ms % 3600000 / 60000);
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + m + 'm';
    return Math.max(1, m) + 'm';
  }

  function renderDevice(ent) {
    var btn = $('hwidReset'), status = $('deviceStatus'), hint = $('hwidHint'), info = $('deviceInfo');
    if (!btn) return;
    if (info) info.hidden = !(ent && ent.hwid_bound_at);
    var linked = !!(ent && ent.hwid_bound_at);
    if ($('deviceEmpty')) $('deviceEmpty').hidden = !ent || linked;
    var acts = btn.closest('.device__actions');
    if (acts) acts.hidden = !linked;
    if ($('tileDevice')) $('tileDevice').textContent = ent && ent.hwid_bound_at ? 'Linked' : 'Not linked';
    clearInterval(hwidTimer);
    btn.classList.remove('is-confirm');
    btn.textContent = 'Reset HWID';
    if (!ent) {
      status.textContent = 'Your plan works on one PC at a time. Get a plan to link a device.';
      btn.disabled = true;
      hint.textContent = 'You can reset once every 3 days.';
      return;
    }
    status.innerHTML = ent.hwid_bound_at
      ? 'Locked to <b>one PC</b> since ' + formatDate(ent.hwid_bound_at) + '.'
      : 'No PC linked yet. It takes three steps:';
    function tick() {
      var next = ent.hwid_reset_at ? new Date(ent.hwid_reset_at).getTime() + HWID_COOLDOWN_MS : 0;
      var wait = next - Date.now();
      if (!ent.hwid_bound_at) {
        btn.disabled = true;
        hint.textContent = 'Nothing to reset yet.';
      } else if (wait > 0) {
        btn.disabled = true;
        hint.textContent = 'You can reset once every 3 days.';
      } else {
        btn.disabled = false;
        hint.textContent = 'You can reset once every 3 days.';
      }
      if (ent.hwid_bound_at) {
        $('devLinked').textContent = formatDate(ent.hwid_bound_at);
        $('devSeen').textContent = ent.hwid_last_seen_at ? ago(ent.hwid_last_seen_at) : 'Not yet';
        $('devNext').textContent = wait > 0 ? 'in ' + untilText(wait) : 'Available now';
      }
    }
    tick();
    hwidTimer = setInterval(tick, 30000);
  }

  function sayDevice(html, kind) {
    var el = $('deviceMsg');
    el.innerHTML = html;
    el.dataset.kind = kind || '';
    el.hidden = !html;
  }

  var hwidBtn = $('hwidReset');
  if (hwidBtn) hwidBtn.addEventListener('click', function () {
    if (!auth || hwidBtn.disabled) return;
    /* First click asks to confirm, second click resets */
    if (!hwidBtn.classList.contains('is-confirm')) {
      hwidBtn.classList.add('is-confirm');
      hwidBtn.textContent = 'Click again to reset';
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(function () {
        hwidBtn.classList.remove('is-confirm');
        hwidBtn.textContent = 'Reset HWID';
      }, 4000);
      return;
    }
    clearTimeout(confirmTimer);
    hwidBtn.disabled = true;
    hwidBtn.textContent = 'Resetting…';
    auth.client.rpc('reset_my_hwid').then(function (res) {
      var row = res.data && (Array.isArray(res.data) ? res.data[0] : res.data);
      if (res.error || !row) {
        sayDevice('Couldn’t reset your HWID. Try again in a minute.', 'err');
      } else if (row.ok) {
        sayDevice('<strong>HWID reset.</strong> Open Lithium on your new PC to link it. Next reset available ' + formatDate(row.next_reset_at) + '.', 'ok');
      } else if (row.reason === 'COOLDOWN') {
        sayDevice('You can reset again in ' + untilText(new Date(row.next_reset_at) - Date.now()) + '.', 'err');
      } else if (row.reason === 'NO_DEVICE') {
        sayDevice('No PC is linked yet, so there’s nothing to reset.', '');
      } else {
        sayDevice('You need an active plan to reset your HWID.', 'err');
      }
      loadStatus();
    });
  });

  function loadStatus() {
    if (!auth) return Promise.resolve();
    var cols = 'plan, starts_at, expires_at, role_synced, hwid_bound_at, hwid_reset_at';
    function q(withSeen) {
      return auth.client.from('entitlements').select(cols + (withSeen ? ', hwid_last_seen_at' : '')).maybeSingle();
    }
    return q(true)
      .then(function (res) {
        // Database not updated yet (no hwid_last_seen_at column): fall back quietly.
        if (res.error && /hwid_last_seen_at/.test(res.error.message || '')) return q(false);
        return res;
      })
      .then(function (res) {
        if (res.error) {
          console.error('[Lithium] Could not read your plan:', res.error);
          $('planSub').textContent = 'Couldn’t load your plan (' + (res.error.code || '') + ' ' + (res.error.message || 'unknown error') + ')';
          return;
        }
        render(res.data);
      });
  }

  /* ---------------- Calling the redeem-key function ---------------- */
  function callServer(body) {
    body.provider_token = auth.session && auth.session.provider_token ? auth.session.provider_token : undefined;
    return auth.client.functions.invoke('redeem-key', { body: body }).then(function (res) {
      if (res.error) {
        return { ok: false, message: 'We couldn’t reach the server. Check your connection and try again.' };
      }
      return res.data || { ok: false, message: 'Unexpected response. Try again.' };
    });
  }

  function roleNote(role) {
    if (role === 'added') return ' Your Discord role is ready.';
    if (role === 'not_in_server') {
      return ' <a href="' + DISCORD_INVITE + '" target="_blank" rel="noopener">Join our Discord</a> and your role is added automatically within 10 minutes.';
    }
    return ' Your Discord role will be added shortly.';
  }

  function syncRole() {
    var retry = $('roleRetry');
    if (retry) { retry.disabled = true; retry.textContent = 'Checking…'; }
    callServer({ action: 'sync' }).then(function (data) {
      if (data.ok && data.role === 'added') say('Your Discord role has been given.', 'ok');
      else if (data.ok) say('Still waiting for you to join the server.' + roleNote(data.role), '');
      else say(data.message, 'err');
      loadStatus();
    });
  }

  /* ---------------- Redeem form ---------------- */
  function cleanKey(value) {
    var raw = String(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.indexOf('LITH') === 0) raw = raw.slice(4);
    raw = raw.slice(0, 20);
    if (!raw) return '';
    return 'LITH-' + raw.match(/.{1,5}/g).join('-');
  }

  function keyComplete(key) { return /^LITH(-[A-Z0-9]{5}){4}$/.test(key); }

  /* While typing: just uppercase. On paste / leaving the field: tidy into
     LITH-XXXXX-XXXXX-XXXXX-XXXXX. The button enables as soon as it's valid. */
  function refresh() {
    button.disabled = !auth || !keyComplete(cleanKey(input.value));
  }
  input.addEventListener('input', function (e) {
    var pos = input.selectionStart;
    var upper = input.value.toUpperCase();
    if (upper !== input.value) { input.value = upper; input.setSelectionRange(pos, pos); }
    if (e.inputType === 'insertFromPaste') input.value = cleanKey(input.value) || input.value;
    refresh();
    if (msg.dataset.kind === 'err') say('', '');
  });
  input.addEventListener('blur', function () {
    var tidy = cleanKey(input.value);
    if (tidy && keyComplete(tidy)) input.value = tidy;
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var key = cleanKey(input.value);
    if (!auth || !keyComplete(key)) return;
    button.disabled = true;
    button.textContent = 'Checking…';
    say('', '');
    callServer({ key: key }).then(function (data) {
      button.textContent = 'Redeem';
      if (!data.ok) {
        say(data.message || 'That didn’t work. Try again.', 'err');
        refresh();
        return;
      }
      var until = data.expires_at ? '. Active until ' + formatDate(data.expires_at) + '.' : '. It never expires.';
      say('<strong>' + (data.plan_name || 'Plan') + ' activated</strong>' + until + roleNote(data.role), 'ok');
      input.value = '';
      var card = $('redeem');
      card.classList.remove('is-success');
      void card.offsetWidth;
      card.classList.add('is-success');
      loadStatus();
      loadKeys();
    });
  });

  /* ---------------- Komerza checkout (popup on this page) ----------------
     Passes the buyer's email and their Lithium account so the order is
     linked to them and the bot can DM their key. */
  var PLANS_BUYABLE = { starter: 1, pro: 1, lifetime: 1 };
  var selectedPlan = (new URLSearchParams(location.search).get('plan') || '').toLowerCase();
  var komerzaReady = null;

  function loadKomerza() {
    if (komerzaReady) return komerzaReady;
    komerzaReady = new Promise(function (resolve, reject) {
      if (window.Komerza) { resolve(window.Komerza); return; }
      var s = document.createElement('script');
      s.src = 'https://checkout.komerza.com/embed/embed.iife.js';
      s.async = true;
      s.onload = function () {
        try { window.Komerza.init({ preload: false }); } catch (e) {}
        resolve(window.Komerza);
      };
      s.onerror = function () { komerzaReady = null; reject(new Error('Checkout failed to load')); };
      document.head.appendChild(s);
    });
    return komerzaReady;
  }

  function setupCheckout() {
    var btn = $('buyButton');
    var products = window.LITHIUM_KOMERZA || {};
    var product = PLANS_BUYABLE[selectedPlan] && products[selectedPlan];
    if (!btn || !product || !product.productId) return;

    btn.removeAttribute('aria-disabled');
    var price = (($('buyPrice') && $('buyPrice').textContent) || '').split(' ')[0];
    var payLabel = price ? 'Pay ' + price : 'Checkout';
    btn.textContent = payLabel;
    btn.addEventListener('mouseenter', function () { loadKomerza().catch(function () {}); }, { once: true });
    btn.addEventListener('click', function () {
      btn.textContent = 'Opening checkout…';
      loadKomerza().then(function (K) {
        var item = { productId: product.productId, quantity: 1 };
        if (product.variantId) item.variantId = product.variantId;
        var opts = {
          items: [item],
          theme: 'dark',
          returnUrl: location.origin + '/dashboard?purchased=' + selectedPlan,
          metadata: {
            lithium_user: auth && auth.session ? auth.session.user.id : '',
            discord_id: auth && auth.profile ? auth.profile.id : '',
            plan: selectedPlan
          }
        };
        if (auth && auth.profile && auth.profile.email) opts.email = auth.profile.email;
        K.open(opts);
        btn.textContent = payLabel;
      }).catch(function () {
        btn.textContent = payLabel;
        say('Checkout couldn’t load. Check your connection or ad blocker and try again.', 'err');
      });
    });
  }

  /* Back from the free-key page: key is already active */
  (function () {
    var q = new URLSearchParams(location.search);
    if (q.get('claimed') !== 'free') return;
    var t = $('thanksMsg');
    if (!t) return;
    t.replaceChildren();
    var b = document.createElement('strong'); b.textContent = 'Free key activated. ';
    t.append(b, 'You have 24 hours of Lithium. Open the app and sign in with Discord to start.');
    t.hidden = false;
    q.delete('claimed');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  })();

  /* Back from checkout: find the new key, redeem it automatically, and show
     the result in the same popup used for choosing a plan. */
  (function () {
    var bought = (new URLSearchParams(location.search).get('purchased') || '').toLowerCase();
    if (!PLANS_BUYABLE[bought]) return;
    var name = PLAN_NAMES[bought];
    var card = $('buyCard'), note = $('buyNote');
    if (!card || !note) return;

    // Popup in "result" mode: no email hint, no Change plan, no checkout line
    var email = $('buyEmail'); if (email) email.hidden = true;
    var change = card.querySelector('.buy__change'); if (change) change.hidden = true;
    var fine = card.querySelector('.buy__fine'); if (fine) fine.hidden = true;
    $('buyImg').src = 'images/plan-' + bought + '.svg';
    var oldBtn = $('buyButton'), btn = oldBtn.cloneNode(false);
    oldBtn.replaceWith(btn);
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      card.classList.remove('is-on'); document.body.classList.remove('buy-open');
      var u = new URL(location.href); u.searchParams.delete('purchased');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    });

    function view(title, sub, html, label, busy) {
      $('buyTitle').textContent = title;
      $('buyPrice').textContent = sub;
      note.innerHTML = html;
      note.hidden = !html;
      btn.textContent = label;
      btn.disabled = !!busy;
      btn.setAttribute('aria-disabled', busy ? 'true' : 'false');
    }
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    view('Activating ' + name + '…', 'Payment received', 'Setting up your plan. This takes a few seconds.', 'Please wait', true);
    card.classList.add('is-on'); document.body.classList.add('buy-open');

    function redeem(key) {
      callServer({ key: key }).then(function (data) {
        if (data && data.ok) {
          var until = data.expires_at ? 'Active until <b>' + formatDate(data.expires_at) + '</b>.' : 'It never expires.';
          view((data.plan_name || name) + ' activated', 'Thanks for your purchase', until + esc(roleNote(data.role)), 'Done', false);
          loadStatus(); loadKeys();
          return;
        }
        // Couldn't use it on this account (e.g. already Lifetime): keep the key safe to gift
        view('Your ' + name + ' key', 'Payment received',
          esc((data && data.message) || 'We couldn’t activate it automatically.') +
          '<br>Key: <code class="buy__key">' + esc(key) + '</code> (also in your Discord DMs and email).', 'Got it', false);
        loadKeys();
      });
    }

    // Komerza's delivery call can land a few seconds after the redirect, so
    // look for the new key for up to ~45 seconds.
    var tries = 0, since = Date.now() - 30 * 60000;
    var waiting = function () {
      view('Payment received', name + ' plan',
        'Your key is on its way to your Discord DMs and email. Redeem it under Subscription when it arrives.', 'Got it', false);
    };
    (function look() {
      tries++;
      if (!auth) { if (tries < 30) return setTimeout(look, 1500); return waiting(); }
      auth.client.rpc('my_unused_keys').then(function (r) {
        var rows = (r && r.data) || [];
        var match = rows.filter(function (k) {
          return k.plan === bought && (!k.created_at || new Date(k.created_at).getTime() >= since);
        })[0];
        if (match) return redeem(match.key);
        if (tries < 30) setTimeout(look, 1500); else waiting();
      }, function () {
        if (tries < 30) setTimeout(look, 1500); else waiting();
      });
    })();
  })();

  /* ---------------- Lithium status (status-data.js) ---------------- */
  (function () {
    var s = window.LITHIUM_STATUS;
    if (!s || !$('statusValue')) return;
    var map = {
      working: { dot: 'dot--ok', label: 'Working' },
      updating: { dot: 'dot--warn', label: 'Updating' },
      down: { dot: 'dot--bad', label: 'Down' }
    };
    var st = map[s.state] || map.working;
    $('statusDot').className = 'dot ' + st.dot;
    $('statusValue').textContent = st.label;
    var bits = [];
    if (s.note) bits.push(s.note);
    else if (s.roblox) bits.push('Client ' + s.roblox);
    if (s.updated) bits.push('updated ' + formatDate(s.updated + 'T12:00:00'));
    $('statusSub').textContent = bits.join(' · ');
  })();

  /* ---------------- What's new (changelog-data.js) ---------------- */
  (function () {
    var log = window.LITHIUM_CHANGELOG;
    var card = $('news'), list = $('newsList');
    if (!card || !Array.isArray(log) || !log.length) return;
    log.slice(0, 3).forEach(function (e, i) {
      var li = document.createElement('li');
      li.className = 'news__item';
      var v = document.createElement('span'); v.className = 'news__v'; v.textContent = 'v' + e.version;
      var body = document.createElement('div'); body.className = 'news__body';
      var b = document.createElement('b'); b.textContent = e.title || '';
      var when = document.createElement('small'); when.textContent = e.date ? formatDate(e.date + 'T12:00:00') : '';
      body.append(b, when);
      if (Array.isArray(e.items) && e.items.length) {
        var ul = document.createElement('ul');
        e.items.forEach(function (t) { var x = document.createElement('li'); x.textContent = t; ul.append(x); });
        body.append(ul);
      }
      if (i === 0) li.classList.add('is-latest');
      li.append(v, body);
      list.append(li);
    });
    card.hidden = false;
  })();

  /* ---------------- Start once signed in ---------------- */
  function maskEmail(email) {
    var at = email.indexOf('@');
    return at > 1 ? email.charAt(0) + '•••' + email.slice(at) : email;
  }

  function start(detail) {
    if (auth) return;
    auth = detail;
    /* Tell buyers which email makes the purchase activate automatically */
    var email = detail.profile && detail.profile.email;
    var hint = $('buyEmail');
    if (hint && email && !new URLSearchParams(location.search).get('purchased')) {
      hint.innerHTML = 'Use <b>' + maskEmail(email) + '</b> at checkout and the key also lands in your Discord DMs.';
      hint.hidden = false;
    }
    refresh();
    loadStatus();
    loadKeys();
    setupCheckout();
  }
  if (window.lithiumAuth) start(window.lithiumAuth);
  window.addEventListener('lithium:signed-in', function (e) { start(e.detail); });
})();
