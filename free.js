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

  function show(id) {
    ['viewSignin', 'viewSteps', 'viewDone'].forEach(function (v) { $(v).classList.toggle('is-on', v === id); });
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
      if (res.error) return { ok: false, message: 'We couldn’t reach the server. Check your connection and try again.' };
      return res.data || { ok: false, message: 'Unexpected response. Try again.' };
    });
  }

  function renderSteps(st) {
    var wk = !!st.workink, ll = !!st.lootlabs;
    $('cpWk').classList.toggle('is-done', wk);
    $('cpLl').classList.toggle('is-done', ll);
    $('cpWk').classList.toggle('is-next', !wk);
    $('cpLl').classList.toggle('is-next', wk && !ll);
    document.querySelector('[data-step="lootlabs"]').disabled = !wk;
    $('claimBtn').disabled = !(wk && ll);
    show('viewSteps');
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
      if (!st.ok) { say(st.message, 'error'); return; }
      if (!st.configured) {
        say('Free keys aren’t switched on yet. Check back soon, or grab a paid plan to start right away.', 'info');
        show('viewDone');
        $('doneNote').textContent = '';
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
      renderSteps(st);
      if (st.plan === 'free' && st.expires_at) $('freeSub').textContent = 'Your free key ends ' + formatWhen(st.expires_at) + '. Do the checkpoints to get a fresh 24 hours.';
    });
  }

  function verifyReturn() {
    if (wkToken) {
      say('Checking checkpoint 1…', 'info');
      return call({ action: 'verify', step: 'workink', token: wkToken }).then(function (r) {
        say(r.ok ? 'Checkpoint 1 done. One more to go.' : r.message, r.ok ? 'success' : 'error');
      });
    }
    if (llNonce) {
      say('Checking checkpoint 2…', 'info');
      return call({ action: 'verify', step: 'lootlabs', nonce: llNonce }).then(function (r) {
        say(r.ok ? 'Both checkpoints done. Grab your key.' : r.message, r.ok ? 'success' : 'error');
      });
    }
    return Promise.resolve();
  }

  document.addEventListener('click', function (e) {
    var go = e.target.closest && e.target.closest('.go[data-step]');
    if (!go || !auth || go.disabled) return;
    go.disabled = true;
    go.textContent = 'Opening…';
    call({ action: 'start', step: go.getAttribute('data-step') }).then(function (r) {
      if (r.ok && r.url) { location.href = r.url; return; }
      go.disabled = false;
      go.textContent = 'Start';
      say(r.message, 'error');
    });
  });

  $('claimBtn').addEventListener('click', function () {
    var btn = $('claimBtn');
    if (!auth || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Creating your key…';
    call({ action: 'claim' }).then(function (r) {
      if (!r.ok) {
        btn.textContent = 'Get my 24-hour key';
        say(r.message, 'error');
        refresh();
        return;
      }
      say('', '');
      showDone(r.key, r.expires_at, 'Active until ' + formatWhen(r.expires_at) + '. Paste this key into Lithium. It’s also on your dashboard.');
    });
  });

  $('keyCopy').addEventListener('click', function () {
    var key = $('keyText').textContent, b = $('keyCopy');
    var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(key).then(done, function () { window.prompt('Your key:', key); });
    else window.prompt('Your key:', key);
  });

  function start(detail) {
    if (auth) return;
    auth = detail;
    say('', '');
    verifyReturn().then(refresh);
  }

  window.addEventListener('lithium:signed-out', function () {
    show('viewSignin');
    if (wkToken || llNonce) say('Sign in again to continue where you left off.', 'info');
  });
  if (window.lithiumAuth) start(window.lithiumAuth);
  window.addEventListener('lithium:signed-in', function (e) { start(e.detail); });
})();
