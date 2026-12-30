import test from 'node:test';
import assert from 'node:assert/strict';
import { publicConfig } from '../api/config.js';
import { createClient, validMediaPath, validatePost } from '../cms/client.js';

const config = { url: 'https://example.supabase.co', key: 'sb_publishable_test' };
const memory = () => {
  const data = new Map();
  return { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
};

test('configuration refuses secret keys and unrelated origins', () => {
  assert.deepEqual(publicConfig({ SUPABASE_URL: config.url, SUPABASE_PUBLISHABLE_KEY: config.key }), config);
  assert.equal(publicConfig({ SUPABASE_URL: config.url, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_do-not-expose' }), null);
  assert.equal(publicConfig({ SUPABASE_URL: 'https://evil.example', SUPABASE_PUBLISHABLE_KEY: config.key }), null);
  const legacy = `header.${Buffer.from('{"role":"service_role"}').toString('base64url')}.signature`;
  assert.equal(publicConfig({ SUPABASE_URL: config.url, SUPABASE_PUBLISHABLE_KEY: legacy }), null);
});

test('login sends credentials only to auth and attaches access token to edits', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    if (url.includes('/token?')) return Response.json({ access_token: 'test-token', refresh_token: 'test-refresh', expires_in: 3600 });
    return Response.json(true);
  };
  const client = createClient(config, memory());
  await client.login('morag@example.test', 'some password');
  assert.equal(await client.isAdmin(), true);
  assert.equal(requests[0].url, `${config.url}/auth/v1/token?grant_type=password`);
  assert.equal(requests[1].options.headers.Authorization, 'Bearer test-token');
});

test('expired session is refreshed once for simultaneous requests', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  let refreshes = 0;
  globalThis.fetch = async url => {
    if (url.includes('refresh_token')) {
      refreshes++;
      return Response.json({ access_token: 'new', refresh_token: 'new-refresh', expires_in: 3600 });
    }
    return Response.json(true);
  };
  const storage = memory();
  storage.setItem('simpson-editor-session', JSON.stringify({ access_token: 'expired', refresh_token: 'refresh', expires_at: 1 }));
  const client = createClient(config, storage);
  assert.deepEqual(await Promise.all([client.accessToken(), client.accessToken()]), ['new', 'new']);
  assert.equal(refreshes, 1);
});

test('only valid gallery paths can be displayed', () => {
  const client = createClient(config, memory());
  const path = '01234567-89ab-cdef-0123-456789abcdef/01234567-89ab-cdef-0123-456789abcdef.jpg';
  assert.equal(validMediaPath(path), true);
  assert.equal(client.publicUrl(path), `${config.url}/storage/v1/object/public/gallery/${path}`);
  assert.throws(() => client.publicUrl('../../secret'));
});

test('empty updates cannot be published', () => {
  assert.throws(() => validatePost({ title: ' ', body: '', media_path: null }));
  assert.doesNotThrow(() => validatePost({ title: '', body: 'Choir news', media_path: null }));
  assert.doesNotThrow(() => validatePost({ title: '', body: '', media_path: 'image' }));
});
