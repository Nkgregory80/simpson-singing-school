export function publicConfig(env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key) return null;
  let publishable = key.startsWith('sb_publishable_');
  if (!publishable) {
    try {
      publishable = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon';
    } catch {
      return null;
    }
  }
  return publishable ? { url: url.replace(/\/$/, ''), key } : null;
}

export function GET() {
  const config = publicConfig(process.env);
  return Response.json(config || { error: 'The editor is not set up yet. Please ask your website helper.' }, {
    status: config ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
