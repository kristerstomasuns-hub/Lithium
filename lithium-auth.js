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
    return /^(starter|pro|lifetime)$/.test(plan) ? '?plan=' + plan : '';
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
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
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
            redirectTo: new URL('account.html' + planQuery(), window.location.href).href,
            scopes: 'identify email'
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
      window.location.replace('dashboard.html?signedout=1');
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
  if (params.get('signedout') === '1') setMessage('You have signed out.', 'success');

  var loginView = doc.querySelector('[data-auth-view="login"]');
  var accountView = doc.querySelector('[data-auth-view="account"]');
  if (loginView && params.get('mode') === 'create') {
    var title = doc.getElementById('authTitle');
    if (title) title.textContent = 'Create your account';
    var sub = doc.getElementById('authSub');
    if (sub) sub.textContent = 'Your first Discord sign-in creates your Lithium account automatically.';
    var eyebrow = doc.getElementById('authEyebrow');
    if (eyebrow) eyebrow.textContent = 'Get started';
  }

  client.auth.onAuthStateChange(function (event, session) {
    if (event === 'SIGNED_IN' && loginView && session) window.location.replace('account.html' + planQuery());
    if (event === 'SIGNED_OUT' && accountView) window.location.replace('dashboard.html?signedout=1');
  });

  client.auth.getSession().then(function (response) {
    if (response.error) {
      setMessage('We could not check your sign-in session. Reload and try again.', 'error');
      return;
    }
    var session = response.data && response.data.session;
    if (loginView && session) {
      window.location.replace('account.html' + planQuery());
      return;
    }
    if (accountView && !session) {
      window.location.replace('dashboard.html?reason=signin');
      return;
    }
    if (!accountView || !session || !session.user) return;

    var user = session.user;
    var identity = (user.identities || []).find(function (item) { return item.provider === 'discord'; });
    var identityData = identity && identity.identity_data || {};
    var metadata = user.user_metadata || {};
    var username = metadata.global_name || metadata.username || metadata.user_name || metadata.name || metadata.full_name || identityData.global_name || identityData.username || identityData.name || 'Discord user';
    var userId = identityData.provider_id || identityData.id || identity && identity.id || user.id;
    var usernameEl = doc.getElementById('discordUsername');
    var idEl = doc.getElementById('discordUserId');
    if (usernameEl) usernameEl.textContent = username;
    if (idEl) idEl.textContent = userId;
    if (signOut) signOut.disabled = false;
    setMessage('You are signed in with Discord.', 'success');
  });
})();
