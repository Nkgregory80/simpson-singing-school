const SESSION_KEY = 'simpson-editor-session';

export async function configuration() {
  const response = await fetch('/api/config');
  if (!response.ok) throw new Error('The editor is not set up yet. Please ask your website helper.');
  return response.json();
}

export function createClient(config, storage = sessionStorage) {
  let session = null;
  try {
    session = JSON.parse(storage.getItem(SESSION_KEY));
  } catch {
    storage.removeItem(SESSION_KEY);
  }
  let refreshing;

  function remember(value) {
    session = value;
    if (value) storage.setItem(SESSION_KEY, JSON.stringify(value));
    else storage.removeItem(SESSION_KEY);
  }

  async function request(path, { method = 'GET', body, headers = {}, token } = {}) {
    let response;
    try {
      response = await fetch(`${config.url}${path}`, {
        method,
        headers: {
          apikey: config.key,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Error('The internet connection dropped. Please try again.');
    }
    if (!response.ok) {
      const error = new Error(response.status === 401 || response.status === 403
        ? 'Please log in again. Your writing is still here.'
        : 'That could not be saved or loaded. Please try again.');
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  async function accessToken() {
    if (!session?.refresh_token) throw Object.assign(new Error('Please log in again. Your writing is still here.'), { status: 401 });
    if (session.expires_at * 1000 > Date.now() + 60000) return session.access_token;
    if (!refreshing) {
      refreshing = request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: session.refresh_token },
      }).then(value => {
        remember({ ...value, expires_at: Math.floor(Date.now() / 1000) + value.expires_in });
        return value.access_token;
      }).catch(error => {
        if (error.status === 400 || error.status === 401) {
          remember(null);
          error.status = 401;
          error.message = 'Please log in again. Your writing is still here.';
        }
        throw error;
      }).finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  async function authenticated(path, options = {}) {
    return request(path, { ...options, token: await accessToken() });
  }

  return {
    request, authenticated, accessToken,
    storageUrl: config.url,
    key: config.key,
    hasSession: () => !!session,
    async login(email, password) {
      try {
        const value = await request('/auth/v1/token?grant_type=password', {
          method: 'POST', body: { email, password },
        });
        remember({ ...value, expires_at: Math.floor(Date.now() / 1000) + value.expires_in });
      } catch (error) {
        if (error.status === 400 || error.status === 401) {
          error.status = 400;
          error.message = 'That email or password is not right. Please try again.';
        }
        if (error.status === 429) error.message = 'Too many tries. Please wait a few minutes before trying again.';
        throw error;
      }
    },
    acceptRecovery(params) {
      if (params.get('type') !== 'recovery' || !params.get('access_token') || !params.get('refresh_token')) return false;
      remember({
        access_token: params.get('access_token'),
        refresh_token: params.get('refresh_token'),
        expires_at: Math.floor(Date.now() / 1000) + Number(params.get('expires_in') || 0),
      });
      return true;
    },
    async logout() {
      try {
        if (session) await authenticated('/auth/v1/logout', { method: 'POST', body: {} });
      } finally {
        remember(null);
      }
    },
    async recover(email) {
      await request(`/auth/v1/recover?redirect_to=${encodeURIComponent(`${location.origin}/admin/`)}`, {
        method: 'POST', body: { email },
      });
    },
    async password(password) {
      await authenticated('/auth/v1/user', { method: 'PUT', body: { password } });
    },
    async isAdmin() {
      return authenticated('/rest/v1/rpc/is_site_admin', { method: 'POST', body: {} });
    },
    publicUrl(path) {
      if (!validMediaPath(path)) throw new Error('Invalid media path');
      return `${config.url}/storage/v1/object/public/gallery/${path}`;
    },
  };
}

export function validMediaPath(path) {
  return typeof path === 'string' && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|mp4|webm|mov)$/.test(path);
}

export function validatePost({ title, body, media_path }) {
  if (!title.trim() && !body.trim() && !media_path) throw new Error('Please write something or choose a picture or video.');
  if (title.length > 200 || body.length > 5000) throw new Error('Please shorten the heading or message.');
}
