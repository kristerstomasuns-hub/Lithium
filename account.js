/* Account page: live plan status, key redemption and Discord role retry.
   Waits for lithium-auth.js to finish signing in, then uses its client. */
(function () {
  'use strict';

  var PLAN_NAMES = { starter: 'Starter', pro: 'Pro', lifetime: 'Lifetime' };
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

  function daysLeft(value) {
    return Math.max(0, Math.ceil((new Date(value) - Date.now()) / 86400000));
  }

  function say(html, kind) {
    msg.innerHTML = html;
    msg.dataset.kind = kind || '';
    msg.hidden = !html;
  }

  /* ---------------- Plan + role status ---------------- */
  function render(ent) {
    var active = ent && (!ent.expires_at || new Date(ent.expires_at) > new Date());
    $('planDot').className = 'dot ' + (active ? 'dot--ok' : 'dot--off');
    $('roleDot').className = 'dot ' + (active && ent.role_synced ? 'dot--ok' : 'dot--off');

    if (!active) {
      renderDevice(null);
      $('planValue').textContent = 'None yet';
      $('planSub').innerHTML = '<a class="mini-btn" href="/#pricing">Choose a plan <span aria-hidden="true">→</span></a>';
      $('roleValue').textContent = 'None';
      $('roleSub').textContent = 'Comes with your plan';
      return;
    }

    $('planValue').textContent = PLAN_NAMES[ent.plan] || ent.plan;
    if (ent.expires_at) {
      var left = daysLeft(ent.expires_at);
      $('planSub').textContent = 'Ends ' + formatDate(ent.expires_at) + ' · ' + left + (left === 1 ? ' day' : ' days') + ' left';
    } else {
      $('planSub').textContent = 'Never expires';
    }

    if (ent.role_synced) {
      var tag = document.createElement('span');
      tag.className = 'role-tag role-tag--' + ent.plan;
      var ico = document.createElement('img');
      ico.src = 'images/plan-' + ent.plan + '.svg'; ico.alt = ''; ico.width = 22; ico.height = 22;
      tag.append(ico, PLAN_NAMES[ent.plan] || ent.plan);
      $('roleValue').replaceChildren(tag);
      $('roleSub').textContent = 'Given in our Discord';
    } else {
      $('roleValue').textContent = 'Pending';
      $('roleSub').innerHTML = '<a href="' + DISCORD_INVITE + '" target="_blank" rel="noopener" style="color:var(--violet-hi)">Join our Discord</a> · <button class="link-btn" type="button" id="roleRetry">Check again</button>';
      $('roleRetry').addEventListener('click', syncRole);
    }

    renderDevice(ent);

    /* Hide the "plan selected" checkout card once they own a plan that covers it */
    var buy = $('buyCard');
    if (buy && ent.plan === 'lifetime') buy.classList.remove('is-on');
  }

  /* ---------------- Device lock (HWID) ---------------- */
  var HWID_COOLDOWN_MS = 3 * 86400000;
  var hwidTimer = null, confirmTimer = null;

  function untilText(ms) {
    var d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.ceil(ms % 3600000 / 60000);
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + m + 'm';
    return Math.max(1, m) + 'm';
  }

  function renderDevice(ent) {
    var btn = $('hwidReset'), status = $('deviceStatus'), hint = $('hwidHint');
    if (!btn) return;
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
      : 'No PC linked yet. The first PC you open Lithium on gets linked.';
    function tick() {
      var next = ent.hwid_reset_at ? new Date(ent.hwid_reset_at).getTime() + HWID_COOLDOWN_MS : 0;
      var wait = next - Date.now();
      if (!ent.hwid_bound_at) {
        btn.disabled = true;
        hint.textContent = 'Nothing to reset yet.';
      } else if (wait > 0) {
        btn.disabled = true;
        hint.textContent = 'Next reset in ' + untilText(wait);
      } else {
        btn.disabled = false;
        hint.textContent = 'You can reset once every 3 days.';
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
    return auth.client
      .from('entitlements')
      .select('plan, expires_at, role_synced, hwid_bound_at, hwid_reset_at')
      .maybeSingle()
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
      return ' <a href="' + DISCORD_INVITE + '" target="_blank" rel="noopener">Join our Discord</a> and your role will be added automatically within the hour.';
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
      var until = data.expires_at ? ' — active until ' + formatDate(data.expires_at) + '.' : ' — it never expires.';
      say('<strong>' + (data.plan_name || 'Plan') + ' activated</strong>' + until + roleNote(data.role), 'ok');
      input.value = '';
      var card = $('redeem');
      card.classList.remove('is-success');
      void card.offsetWidth;
      card.classList.add('is-success');
      loadStatus();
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
    btn.textContent = 'Checkout →';
    btn.addEventListener('mouseenter', function () { loadKomerza().catch(function () {}); }, { once: true });
    btn.addEventListener('click', function () {
      btn.textContent = 'Opening checkout…';
      loadKomerza().then(function (K) {
        var item = { productId: product.productId, quantity: 1 };
        if (product.variantId) item.variantId = product.variantId;
        var opts = {
          items: [item],
          theme: 'dark',
          returnUrl: location.origin + '/account.html?purchased=' + selectedPlan,
          metadata: {
            lithium_user: auth && auth.session ? auth.session.user.id : '',
            discord_id: auth && auth.profile ? auth.profile.id : '',
            plan: selectedPlan
          }
        };
        if (auth && auth.profile && auth.profile.email) opts.email = auth.profile.email;
        K.open(opts);
        btn.textContent = 'Checkout →';
      }).catch(function () {
        btn.textContent = 'Checkout →';
        say('Checkout couldn’t load. Check your connection or ad blocker and try again.', 'err');
      });
    });
  }

  /* Back from checkout */
  (function () {
    var bought = (new URLSearchParams(location.search).get('purchased') || '').toLowerCase();
    if (!PLANS_BUYABLE[bought]) return;
    var t = $('thanksMsg');
    t.innerHTML = '<strong>Thanks for your purchase!</strong> Your ' + PLAN_NAMES[bought] +
      ' key is on its way to your Discord DMs and your email. Paste it below to start your plan.';
    t.hidden = false;
    var buy = $('buyCard');
    if (buy) buy.classList.remove('is-on');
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
    if (hint && email) {
      hint.innerHTML = 'Pay with <b>' + maskEmail(email) + '</b> at checkout and our bot will DM you your key on Discord.';
      hint.hidden = false;
    }
    refresh();
    loadStatus();
    setupCheckout();
  }
  if (window.lithiumAuth) start(window.lithiumAuth);
  window.addEventListener('lithium:signed-in', function (e) { start(e.detail); });
})();
