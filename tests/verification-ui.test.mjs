import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const html = await readFile(new URL('../verify.html', import.meta.url), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const settle = () => new Promise(resolve => setImmediate(resolve));
function page(statuses = ['verified'], {session = true, linked = true, fetcher} = {}) {
  const elements = new Map(), storage = new Map([['lithium_verify_challenge', 'a'.repeat(43)]]), timers = new Map(), listeners = {};
  let now = 100, timerId = 0;
  const calls = [];
  const el = id => {
    if (!elements.has(id)) elements.set(id, {className: '', innerHTML: '', classList: {toggle(name, value) {this[name] = value;}}, addEventListener(event, fn) {this[event] = fn;}});
    return elements.get(id);
  };
  const sandbox = {
    document: {readyState: 'complete', getElementById: el},
    window: {LITHIUM_SUPABASE_CONFIG: {url: 'https://osavauxqnqfecpxahwgp.supabase.co', publishableKey: 'public'}, supabase: {createClient: () => ({auth: {getSession: async () => ({data: {session: session ? {user: {identities: linked ? [{provider: 'discord'}] : []}, access_token: 'fixture'} : null}})}})}, addEventListener(event, fn) {listeners[event] = fn;}},
    sessionStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
    location: {href: 'https://lithium-exec.com/verify.html', hash: ''}, history: {replaceState() {}}, URL, AbortController,
    Date: {now: () => now}, setTimeout(fn, delay) {const id = ++timerId; timers.set(id, {fn, delay}); return id;}, clearTimeout(id) {timers.delete(id);},
    fetch: async (url, opts) => {calls.push({url, opts, body: JSON.parse(opts.body)}); return fetcher ? fetcher(url, opts) : {ok: true, json: async () => ({status: statuses.shift()})};}
  };
  vm.runInNewContext(code, sandbox);
  return {el, storage, timers, calls, listeners, async tick(delay) {const entry = [...timers].find(([, v]) => v.delay === delay); assert.ok(entry, `timer ${delay} exists`); timers.delete(entry[0]); now += delay; await entry[1].fn(); await settle();}, advance(ms) {now += ms;}};
}
test('auto starts once and keeps loading until role acknowledgement', async () => {
  const p = page(['pending_role', 'verified']); await settle();
  assert.equal(p.calls.length, 1); assert.equal(p.calls[0].body.action, 'complete');
  assert.equal(p.el('loading').classList.hide, false); assert.equal(p.el('result').innerHTML, '');
  assert.equal(p.storage.size, 1);
  await p.tick(2000);
  assert.equal(p.calls.length, 2); assert.equal(p.calls[1].body.action, 'status');
  assert.match(p.el('result').innerHTML, /Verification complete/); assert.equal(p.storage.size, 0); assert.equal(p.timers.size, 0);
});
test('failed checks stop requests and discard challenge', async () => {
  for (const status of ['daily_limit', 'blocked', 'review', 'expired', 'wrong_account', 'rate_limited', 'disabled', 'unavailable']) {
    const p = page([status]); await settle();
    assert.match(p.el('result').innerHTML, /Verification failed/); assert.equal(p.storage.size, 0); assert.equal(p.timers.size, 0); assert.equal(p.calls.length, 1);
  }
});
test('unauthenticated or unlinked accounts do not send verification requests', async () => {
  const signedOut = page([], {session: false}); await settle(); assert.equal(signedOut.calls.length, 0); assert.equal(signedOut.el('signin').classList.hide, false);
  const unlinked = page([], {linked: false}); await settle(); assert.equal(unlinked.calls.length, 0); assert.equal(unlinked.el('linkbox').classList.hide, false);
});
test('pending approval deadline stops polling without claiming success', async () => {
  const p = page(['pending_role']); await settle(); p.advance(30000); await p.tick(2000);
  assert.equal(p.calls.length, 1); assert.match(p.el('result').innerHTML, /Verification failed/); assert.equal(p.storage.size, 0); assert.equal(p.timers.size, 0);
});
test('a hanging network request is aborted after ten seconds', async () => {
  const p = page([], {fetcher: (_, opts) => new Promise((resolve, reject) => opts.signal.addEventListener('abort', () => reject(new Error('aborted'))))});
  await settle(); await p.tick(10000); assert.match(p.el('result').innerHTML, /Verification failed/); assert.equal(p.calls.length, 1); assert.equal(p.timers.size, 0);
});
test('leaving page aborts active request without sending more requests', async () => {
  const p = page([], {fetcher: (_, opts) => new Promise((resolve, reject) => opts.signal.addEventListener('abort', () => reject(new Error('aborted'))))});
  await settle(); p.listeners.pagehide(); await settle(); assert.equal(p.calls[0].opts.signal.aborted, true); assert.equal(p.timers.size, 0); assert.equal(p.calls.length, 1);
});
test('page loads pinned local SDK with matching integrity and no remote script allowlist', async () => {
  const asset = await readFile(new URL('../assets/vendor/supabase-js-2.120.0.js', import.meta.url));
  const integrity = 'sha384-' + createHash('sha384').update(asset).digest('base64');
  assert.ok(html.includes(`integrity="${integrity}"`));
  assert.doesNotMatch(html, /<script[^>]+src="https?:/); assert.doesNotMatch(html, /cdn\.jsdelivr\.net/);
  assert.doesNotMatch(html, /Keep this page open|Still waiting|Checks passed|confirmBtn/);
});

test('provider checks remain loading until acknowledged completion', async () => { const p = page(['pending_checks', 'pending_role', 'verified']); await settle(); assert.equal(p.el('loading').classList.hide, false); await p.tick(2000); assert.equal(p.el('result').innerHTML, ''); await p.tick(2000); assert.match(p.el('result').innerHTML, /Verification complete/); });
