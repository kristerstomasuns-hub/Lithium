(function () {
  'use strict';

  var doc = document;
  var config = window.LITHIUM_SUPABASE_CONFIG || {};
  var client = null;
  var message = doc.getElementById('authMessage');

  function setMessage(text, kind) {
    if (!message) return;
    message.textContent = text;
    message.dataset.kind = kind || 'info';
    message.hidden = !text;
  }

  /* Keep the plan someone picked on the pricing page through sign-in. */
  function planQuery() {
    var plan = (new URLSearchParams(window.location.search).get('plan') || '').toLowerCase();
    return /^(free|starter|pro|lifetime)$/.test(plan) ? '?plan=' + plan : '';
  }

  /* "Get free key" on the pricing page sends people to /login?plan=free. */
  function wantsFree() {
    return (new URLSearchParams(window.location.search).get('plan') || '').toLowerCase() === 'free';
  }
  function afterLogin() {
    return wantsFree() ? '/dashboard?plan=free' : '/dashboard' + planQuery();
  }

  /* Pulls the Discord display name, @username, ID and avatar out of a Supabase user. */
  function discordProfile(user) {
    var identity = (user.identities || []).find(function (item) { return item.provider === 'discord'; });
    var idata = (identity && identity.identity_data) || {};
    var meta = user.user_metadata || {};
    var claims = meta.custom_claims || idata.custom_claims || {};
    var rawHandle = meta.name || idata.name || meta.user_name || meta.username || idata.username || '';
    var handle = String(rawHandle).replace(/#0$/, '');
    var name = claims.global_name || meta.global_name || idata.global_name || meta.full_name || idata.full_name || handle || 'Discord user';
    var id = meta.provider_id || idata.provider_id || idata.sub || meta.sub || (identity && identity.id) || user.id;
    var avatar = meta.avatar_url || meta.picture || idata.avatar_url || idata.picture || '';
    if (avatar && !/^https:\/\/cdn\.discordapp\.com\//.test(avatar)) avatar = '';
    return { name: name, handle: handle ? '@' + handle : '', id: String(id), avatar: avatar, email: user.email || meta.email || '' };
  }

  function formatDate(value) {
    if (!value) return '—';
    var d = new Date(value);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function maskEmail(email) {
    var at = email.indexOf('@');
    if (at < 2) return email || '—';
    return email.slice(0, 2) + '•••' + email.slice(at);
  }

  function fillProfile(profile, user) {
    var values = {
      name: profile.name,
      handle: profile.handle || '—',
      id: profile.id,
      email: profile.email ? maskEmail(profile.email) : '—',
      created: formatDate(user.created_at),
      lastSignIn: formatDate(user.last_sign_in_at)
    };
    doc.querySelectorAll('[data-user]').forEach(function (el) {
      var key = el.getAttribute('data-user');
      if (key in values) el.textContent = values[key];
      el.classList.remove('skel');
    });
    doc.querySelectorAll('[data-user-initial]').forEach(function (el) {
      el.textContent = (profile.name || '?').trim().charAt(0).toUpperCase() || '?';
    });
    if (profile.avatar) {
      doc.querySelectorAll('[data-user-avatar]').forEach(function (wrap) {
        var img = wrap.querySelector('img');
        if (!img) return;
        img.onload = function () { wrap.classList.add('has-img'); };
        img.onerror = function () { wrap.classList.remove('has-img'); };
        img.src = profile.avatar + (profile.avatar.indexOf('?') === -1 ? '?size=256' : '');
      });
    }
  }

  function disableLoginButtons(disabled) {
    doc.querySelectorAll('[data-discord-login]').forEach(function (button) {
      button.disabled = disabled;
    });
  }

  function createClient() {
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return false;
    if (!/^https:\/\//.test(config.url || '') || !config.publishableKey) return false;
    client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: {
        autoRefreshToken: true, persistSession: true, detectSessionInUrl: true,
        /* No cross-tab lock: a frozen background tab (Opera/Chrome tab sleeping)
           can hold the browser lock forever and leave every new page stuck. */
        lock: function (name, timeout, fn) { return fn(); }
      }
    });
    return true;
  }

  function setupMessage() {
    setMessage('Sign-in is being set up and will be available soon. Questions? Ask in our Discord.', 'error');
  }

  doc.querySelectorAll('[data-discord-login]').forEach(function (button) {
    button.addEventListener('click', async function () {
      if (!client) return setupMessage();
      disableLoginButtons(true);
      var original = button.querySelector('[data-button-label]');
      if (original) original.textContent = 'Connecting to Discord…';
      setMessage('Opening Discord to securely confirm your account…', 'info');
      try {
        var result = await client.auth.signInWithOAuth({
          provider: 'discord',
          options: {
            // Supabase only returns to allow-listed URLs; /account.html is allowed and redirects to /dashboard.
            redirectTo: new URL('/account.html' + (button.getAttribute('data-return') === 'free' ? '?next=free' : planQuery()), window.location.href).href,
            scopes: 'identify email guilds.join'
          }
        });
        if (result.error) throw result.error;
      } catch (error) {
        disableLoginButtons(false);
        if (original) original.textContent = button.dataset.idleLabel || 'Continue with Discord';
        setMessage(error && error.message ? 'Discord sign-in could not start: ' + error.message : 'Discord sign-in could not start. Please try again.', 'error');
      }
    });
  });

  var signOut = doc.getElementById('signOutButton');
  if (signOut) signOut.addEventListener('click', async function () {
    if (!client) return setupMessage();
    signOut.disabled = true;
    try {
      var result = await client.auth.signOut();
      if (result.error) throw result.error;
      window.location.replace('/login?signedout=1');
    } catch (error) {
      setMessage('We could not sign you out just now. Try again.', 'error');
      signOut.disabled = false;
    }
  });

  if (!createClient()) {
    setupMessage();
    disableLoginButtons(true);
    return;
  }

  disableLoginButtons(false);
  var params = new URLSearchParams(window.location.search);
  var oauthError = params.get('error_description') || params.get('error');
  if (oauthError) setMessage('Discord sign-in did not finish. ' + oauthError, 'error');
  if (params.get('signedout') === '1') setMessage('You’ve been signed out.', 'success');

  var loginView = doc.querySelector('[data-auth-view="login"]');
  var accountView = doc.querySelector('[data-auth-view="account"]');
  var freeView = doc.querySelector('[data-auth-view="free"]');
  if (loginView && params.get('mode') === 'create') {
    var title = doc.getElementById('authTitle');
    if (title) title.textContent = 'Create your account';
    var sub = doc.getElementById('authSub');
    if (sub) sub.textContent = 'Your first Discord sign-in creates your Lithium account automatically.';
    var eyebrow = doc.getElementById('authEyebrow');
    if (eyebrow) eyebrow.textContent = 'Get started';
  }

  client.auth.onAuthStateChange(function (event, session) {
    if (event === 'SIGNED_IN' && loginView && session) window.location.replace(afterLogin());
    if (event === 'SIGNED_OUT' && accountView) window.location.replace('/login?signedout=1');
  });

  /* Never hang on the session check: give up after 8 seconds with a clear message. */
  var sessionCheck = Promise.race([
    client.auth.getSession(),
    new Promise(function (resolve) { setTimeout(function () { resolve({ error: { message: 'timeout' } }); }, 8000); })
  ]).catch(function (e) { return { error: e || { message: 'error' } }; });

  sessionCheck.then(function (response) {
    if (response.error) {
      setMessage('We could not check your sign-in session. Reload the page and try again.', 'error');
      window.dispatchEvent(new CustomEvent('lithium:auth-failed'));
      return;
    }
    var session = response.data && response.data.session;
    /* Came back from Discord sign-in started on /free: go back there. */
    if (accountView && session && params.get('next') === 'free') {
      window.location.replace('/free');
      return;
    }
    if (freeView && !session) {
      window.lithiumSignedOut = true;
      window.dispatchEvent(new CustomEvent('lithium:signed-out'));
      return;
    }
    if (loginView && session) {
      window.location.replace(afterLogin());
      return;
    }
    if (accountView && !session) {
      window.location.replace('/login?reason=signin' + (planQuery() ? '&' + planQuery().slice(1) : ''));
      return;
    }
    if (!(accountView || freeView) || !session || !session.user) return;

    var profile = discordProfile(session.user);
    fillProfile(profile, session.user);
    var usernameEl = doc.getElementById('discordUsername');
    var idEl = doc.getElementById('discordUserId');
    if (usernameEl) usernameEl.textContent = profile.name;
    if (idEl) idEl.textContent = profile.id;
    if (signOut) signOut.disabled = false;
    setMessage('You are signed in with Discord.', 'success');
    /* Let page scripts (account.js) use the signed-in client. */
    window.lithiumAuth = { client: client, session: session, profile: profile };
    window.dispatchEvent(new CustomEvent('lithium:signed-in', { detail: window.lithiumAuth }));
  });
})();
