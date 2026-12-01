/* /free: two checkpoints (Work.ink, then LootLabs) → a 24-hour key.
   The free-key edge function checks every step; this page just shows progress. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var auth = null;
  var params = new URLSearchParams(location.search);
  var wkToken = params.get('wk');
  var llNonce = params.get('ll');

  /* Don't leave tokens in the address bar */
  if ((wkToken || llNonce) && history.replaceState) history.replaceState(null, '', '/free');

  /* Back: go where they came from on this site, else the dashboard */
  var back = $('fkBack');
  if (back && document.referrer && new URL(document.referrer).origin === location.origin && !/\/free/.test(document.referrer)) back.href = document.referrer;

  function show(id) {
    ['viewSignin', 'viewSteps', 'viewDone'].forEach(function (v) { $(v).classList.toggle('is-on', v === id); });
    step(id === 'viewDone' ? 2 : 1);
  }

  function step(n) {
    var li = document.querySelectorAll('#fkSteps li:not(.fk__line)');
    li[1].classList.toggle('on', n >= 2);
  }

  function say(text, kind) {
    var el = $('authMessage');
    el.textContent = text || '';
    el.dataset.kind = kind || '';
    el.hidden = !text;
  }

  function formatWhen(value) {
    return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function call(body) {
    return auth.client.functions.invoke('free-key', { body: body }).then(function (res) {
      if (res.error) {
        var status = res.error.context && res.error.context.status;
        // Function not deployed yet (or blocked): treat as "not switched on".
        if (status === 404 || /Failed to send|not found/i.test(res.error.message || '')) {
          console.warn('[Lithium] free-key: the function isn’t deployed (or can’t be reached). Deploy it with Verify JWT on.', status || res.error.message);
          return { ok: false, offline: true };
        }
        console.warn('[Lithium] free-key error', status, res.error.message);
        return { ok: false, message: 'We couldn’t reach the server. Check your connection and try again.' };
      }
      return res.data || { ok: false, message: 'Unexpected response. Try again.' };
    }).catch(function (e) {
      console.warn('[Lithium] free-key request failed', e);
      return { ok: false, message: 'We couldn’t reach the server. Check your connection and reload the page.' };
    });
  }

  function notOn() {
    say('', '');
    $('doneNote').textContent = 'Free keys aren’t switched on yet. Check back soon, or grab a paid plan to start right away.';
    $('keyBox').hidden = true;
    show('viewDone');
  }

  function setSub(route, text) {
    var sub = route.querySelector('.route__sub');
    sub.textContent = text || sub.getAttribute('data-sub');
  }

  function renderRoutes(st) {
    var routes = st.routes || { workink: true, lootlabs: true };
    var steps = st.lootlabs_steps || 2;
    var wk = !!st.workink, ll = Number(st.lootlabs) || 0;
    var rWk = $('routeWk'), rLl = $('routeLl');
    rWk.classList.toggle('is-off', !routes.workink);
    rLl.classList.toggle('is-off', !routes.lootlabs);

    rWk.classList.toggle('is-done', wk);
    rWk.disabled = wk;
    setSub(rWk, wk ? 'Done. Get your key below.' : '');

    var llDone = ll >= steps;
    rLl.classList.toggle('is-done', llDone);
    rLl.disabled = llDone;
    $('llTag').textContent = ll > 0 && !llDone ? 'Step ' + (ll + 1) + ' of ' + steps : steps + ' checkpoints';
    setSub(rLl, llDone ? 'Done. Get your key below.' : ll > 0 ? 'Step ' + ll + ' done. Continue with step ' + (ll + 1) + '.' : '');

    var claim = $('claimBtn');
    claim.hidden = !st.ready;
    claim.disabled = !st.ready;
    show('viewSteps');
    step(st.ready ? 2 : 1);
  }

  function showDone(key, expires, note) {
    if (key) {
      $('keyText').textContent = key;
      $('keyBox').hidden = false;
    }
    $('doneNote').textContent = note;
    show('viewDone');
  }

  function refresh() {
    return call({ action: 'status' }).then(function (st) {
      st = st || {};
      if (st.offline) { notOn(); return; }
      if ($('authMessage').textContent === 'Loading…') say('', '');
      if (!st.ok) { say(st.message || 'Something went wrong. Reload and try again.', 'error'); return; }
      if (!st.configured) {
        console.warn('[Lithium] free-key is deployed but has no route set up. Add WORKINK_LINK + WORKINK_LINK_ID, or LOOTLABS_LINK + LOOTLABS_API_TOKEN, in Edge Functions → Secrets.');
        notOn(); return;
      }
      if (st.blocked === 'PAID_ACTIVE' || st.blocked === 'FREE_ACTIVE') {
        location.replace('/dashboard?plan=free');
        return;
      }
      if (st.blocked === 'PAID_ACTIVE') {
        showDone(null, null, 'You already have the ' + (st.plan ? st.plan.charAt(0).toUpperCase() + st.plan.slice(1) : 'paid') + ' plan, so you don’t need a free key.');
        return;
      }
      if (st.blocked === 'FREE_ACTIVE') {
        showDone(null, null, 'Your free key is active until ' + formatWhen(st.expires_at) + '. You can get a new one when there’s under an hour left. Copy your key from the dashboard.');
        return;
      }
      renderRoutes(st);
      if (st.plan === 'free' && st.expires_at) $('freeSub').textContent = 'Your free key ends ' + formatWhen(st.expires_at) + '. Do the checkpoints to get a fresh 24 hours.';
    }).catch(function (e) {
      console.warn('[Lithium] free page error', e);
      say('Something went wrong loading this page. Reload and try again.', 'error');
    });
  }

  function verifyReturn() {
    if (wkToken) {
      say('Checking your Work.ink checkpoint…', 'info');
      return call({ action: 'verify', step: 'workink', token: wkToken }).then(function (r) {
        if (r.offline) return;
        say(r.ok ? 'Checkpoint complete. Your key is ready to claim below.' : r.message, r.ok ? 'success' : 'error');
      });
    }
    if (llNonce) {
      say('Checking your LootLabs checkpoint…', 'info');
      return call({ action: 'verify', step: 'lootlabs', nonce: llNonce }).then(function (r) {
        if (r.offline) return;
        if (!r.ok) { say(r.message, 'error'); return; }
        say(r.ready ? 'Both checkpoints complete. Your key is ready to claim below.' : 'Checkpoint ' + r.count + ' of 2 complete. One more to go.', 'success');
      });
    }
    return Promise.resolve();
  }

  document.addEventListener('click', function (e) {
    var go = e.target.closest && e.target.closest('.route[data-step]');
    if (!go || !auth || go.disabled) return;
    go.disabled = true;
    setSub(go, 'Opening…');
    call({ action: 'start', step: go.getAttribute('data-step') }).then(function (r) {
      if (r.ok && r.url) {
        // Only ever leave for a full https link (a link saved without https:// would 404 on our own site).
        var dest = String(r.url).trim();
        if (!/^https?:\/\//i.test(dest)) dest = 'https://' + dest.replace(/^\/+/, '');
        // Work.ink's editor shows a numeric ID (work.ink/764534/name), but public links use it in base 62 (work.ink/3cTc/name).
        dest = dest.replace(/^(https?:\/\/(?:www\.)?work\.ink\/)(\d+)(\/)/i, function (_, a, num, c) {
          var abc = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', n = Number(num), s = '';
          do { s = abc[n % 62] + s; n = Math.floor(n / 62); } while (n > 0);
          return a + s + c;
        });
        location.href = dest;
        return;
      }
      if (r.offline) { notOn(); return; }
      go.disabled = false;
      refresh();
      say(r.message, 'error');
    });
  });

  $('claimBtn').addEventListener('click', function () {
    var btn = $('claimBtn');
    if (!auth || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Claiming…';
    call({ action: 'claim' }).then(function (r) {
      if (!r.ok) {
        btn.textContent = 'Claim 24h key';
        if (r.offline) { notOn(); return; }
        say(r.message, 'error');
        refresh();
        return;
      }
      // Claimed (the server already activates it): go straight to the dashboard.
      btn.textContent = 'Opening dashboard…';
      location.replace('/dashboard?claimed=free&tab=plan');
    });
  });

  $('keyCopy').addEventListener('click', function () {
    var key = $('keyText').textContent, b = $('keyCopy').querySelector('span') || $('keyCopy');
    var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(key).then(done, function () { window.prompt('Your key:', key); });
    else window.prompt('Your key:', key);
  });

  function start(detail) {
    if (auth) return;
    auth = detail;
    say('Loading…', 'info');
    verifyReturn().then(refresh, refresh);
  }

  /* Never leave an empty box: if nothing has shown after 10 seconds, say so. */
  setTimeout(function () {
    if (document.querySelector('.free-view.is-on') || !$('authMessage').hidden) return;
    say('This page didn’t finish loading. Reload it, and if that doesn’t help, sign out and back in.', 'error');
  }, 10000);
  window.addEventListener('lithium:auth-failed', function () { show('viewSignin'); });

  function signedOut() {
    if (!wkToken && !llNonce) {
      // Not signed in: use the normal sign-in page, which comes back here afterwards.
      window.location.replace('/login?plan=free');
      return;
    }
    show('viewSignin');
    say('Sign in again to continue where you left off.', 'info');
  }
  window.addEventListener('lithium:signed-out', signedOut);
  if (window.lithiumSignedOut) signedOut();
  if (window.lithiumAuth) start(window.lithiumAuth);
  window.addEventListener('lithium:signed-in', function (e) { start(e.detail); });
})();
