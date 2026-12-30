import { configuration, createClient, validatePost } from '../cms/client.js';

const $ = id => document.getElementById(id);
let client;
let posts = [];
let editing = null;
let removing = null;
let busy = false;
let resume = 'home';

function show(name) {
  document.querySelectorAll('main > section').forEach(section => { section.hidden = section.id !== name; });
  if (name !== 'login') resume = name;
  window.scrollTo(0, 0);
}

function notice(id, message) {
  $('status').hidden = $('error').hidden = true;
  if (id && message) {
    $(id).textContent = message;
    $(id).hidden = false;
    $(id).scrollIntoView({ block: 'center' });
  }
}

async function run(action) {
  if (busy) return;
  busy = true;
  notice();
  document.querySelectorAll('button').forEach(button => { button.disabled = true; });
  try {
    await action();
  } catch (error) {
    if (error.status === 401) show('login');
    notice('error', error.message || 'Something went wrong. Please try again.');
  } finally {
    busy = false;
    $('progress').hidden = true;
    document.querySelectorAll('button').forEach(button => { button.disabled = false; });
  }
}

function element(parent, tag, props = {}) {
  const child = Object.assign(document.createElement(tag), props);
  parent.append(child);
  return child;
}

async function home(message) {
  posts = await client.authenticated('/rest/v1/gallery_posts?select=*&order=created_at.desc');
  $('posts').replaceChildren();
  if (!posts.length) $('posts').textContent = 'No updates yet.';
  for (const post of posts) {
    const card = element($('posts'), 'div', { className: 'card' });
    element(card, 'strong', { textContent: post.title || post.body || 'Picture or video' });
    element(card, 'button', { className: 'secondary', textContent: 'Change', onclick: () => openPost(post) });
    element(card, 'button', { className: 'danger', textContent: 'Remove', onclick: () => {
      removing = post;
      $('delete-title').textContent = post.title || post.body || 'Picture or video';
      notice();
      show('delete');
    } });
  }
  show('home');
  notice('status', message);
}

function openPost(post) {
  editing = post;
  $('post').querySelector('form').reset();
  $('post-heading').textContent = post ? 'Change this update' : 'Add an update';
  $('title').value = post?.title || '';
  $('body').value = post?.body || '';
  $('alt').value = post?.alt || '';
  $('existing').replaceChildren();
  if (post?.media_path) {
    element($('existing'), 'p', { textContent: 'Current picture or video:' });
    const media = element($('existing'), post.media_type === 'video' ? 'video' : 'img', {
      src: client.publicUrl(post.media_path),
    });
    if (post.media_type === 'video') media.controls = true;
    else media.alt = post.alt || '';
    const label = element($('existing'), 'label', { className: 'tick' });
    element(label, 'input', { type: 'checkbox', id: 'remove-media' });
    label.append(' Remove this picture or video');
  }
  notice();
  show('post');
}

async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error()), 'image/jpeg', 0.85));
  } catch {
    throw new Error('That picture could not be opened. Please choose another one.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function upload(file, id) {
  const videos = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  const video = Object.hasOwn(videos, file.type);
  if (!video && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, WebP picture or MP4, WebM or MOV video.');
  }
  if (video && file.size > 50 * 1024 * 1024) throw new Error('This video is too big. The maximum is 50 MB.');
  const body = video ? file : await preparePhoto(file);
  const path = `${id}/${crypto.randomUUID()}.${video ? videos[file.type] : 'jpg'}`;
  const token = await client.accessToken();
  $('progress').hidden = false;
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${client.storageUrl}/storage/v1/object/gallery/${path}`);
    xhr.setRequestHeader('apikey', client.key);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', body.type);
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) $('progress').querySelector('progress').value = event.loaded / event.total * 100;
    };
    xhr.onerror = () => reject(new Error('The upload failed. Please check your internet connection and try again.'));
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300
      ? resolve()
      : reject(new Error('The upload failed. Please try again, or ask your website helper.'));
    xhr.send(body);
  });
  return { path, type: video ? 'video' : 'image' };
}

async function deleteFile(path) {
  if (!path) return;
  await client.authenticated('/storage/v1/object/gallery', { method: 'DELETE', body: { prefixes: [path] } });
}

async function savePost() {
  const file = $('file').files[0];
  if (file && !$('consent').checked) throw new Error('Please tick the box to confirm you have permission to publish.');
  const id = editing?.id || crypto.randomUUID();
  const remove = $('remove-media')?.checked || false;
  const title = $('title').value.trim();
  const body = $('body').value.trim();
  validatePost({ title, body, media_path: file ? 'pending' : (remove ? null : editing?.media_path) });
  let added;
  if (file) added = await upload(file, id);
  const oldPath = editing?.media_path;
  const row = {
    id, title, body, alt: $('alt').value.trim(),
    media_path: added?.path || (remove ? null : oldPath || null),
    media_type: added?.type || (remove ? null : editing?.media_type || null),
  };
  try {
    await client.authenticated(editing ? `/rest/v1/gallery_posts?id=eq.${id}` : '/rest/v1/gallery_posts', {
      method: editing ? 'PATCH' : 'POST',
      headers: { Prefer: 'return=representation' },
      body: row,
    });
  } catch (error) {
    if (added) {
      try { await deleteFile(added.path); } catch { console.error('Could not remove unused upload:', added.path); }
    }
    throw error;
  }
  if (oldPath && oldPath !== row.media_path) {
    try { await deleteFile(oldPath); } catch {
      await home('Saved, but the old file could not be removed from storage. Please ask your website helper.');
      return;
    }
  }
  await home('Saved! Your update is on the website.');
}

async function editWords() {
  const response = await fetch('../');
  if (!response.ok) throw new Error('Could not load the website wording. Please try again.');
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const saved = await client.authenticated('/rest/v1/site_wording?select=key,value');
  const values = new Map(saved.map(row => [row.key, row.value]));
  $('word-fields').replaceChildren();
  for (const item of page.querySelectorAll('[data-editable]')) {
    const key = item.dataset.editable;
    const label = element($('word-fields'), 'label', { htmlFor: `word-${key}`, textContent: item.dataset.label });
    const field = element($('word-fields'), 'textarea', { id: label.htmlFor, name: key, rows: 4, maxLength: 5000 });
    field.value = values.has(key) ? values.get(key) : item.textContent.trim();
  }
  show('wording');
}

function submit(section, action) {
  $(section).querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    run(action);
  });
}

submit('login', async () => {
  await client.login($('email').value.trim(), $('password').value);
  $('password').value = '';
  if (!await client.isAdmin()) {
    await client.logout();
    throw new Error('This account is not allowed to edit the website. Please ask your website helper.');
  }
  if (resume === 'home') await home();
  else show(resume);
});
submit('recovery', async () => {
  if ($('new-password').value !== $('again').value) throw new Error('The two passwords do not match.');
  await client.password($('new-password').value);
  $('recovery').querySelector('form').reset();
  if (!await client.isAdmin()) {
    await client.logout();
    show('login');
    throw new Error('This account is not allowed to edit the website. Please ask your website helper.');
  }
  await home('Your new password is saved.');
});
submit('post', savePost);
submit('wording', async () => {
  const rows = [...new FormData($('wording').querySelector('form'))].map(([key, value]) => ({ key, value }));
  await client.authenticated('/rest/v1/site_wording?on_conflict=key', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: rows,
  });
  await home('Saved! Your new words are on the website.');
});

$('show-password').addEventListener('change', () => { $('password').type = $('show-password').checked ? 'text' : 'password'; });
$('forgot').addEventListener('click', () => run(async () => {
  const email = $('email');
  if (!email.reportValidity()) return;
  await client.recover(email.value.trim());
  notice('status', 'If that email is registered, a password reset link is on its way. Please check your email.');
}));
$('add').addEventListener('click', () => openPost(null));
$('words').addEventListener('click', () => run(editWords));
document.querySelectorAll('.back').forEach(button => button.addEventListener('click', () => run(() => home())));
$('delete-confirm').addEventListener('click', () => run(async () => {
  await client.authenticated(`/rest/v1/gallery_posts?id=eq.${removing.id}`, { method: 'DELETE' });
  try {
    await deleteFile(removing.media_path);
    await home('The update has been removed.');
  } catch {
    await home('The update is removed, but its file could not be deleted from storage. Please ask your website helper.');
  }
}));
$('logout').addEventListener('click', () => run(async () => {
  try { await client.logout(); } finally { resume = 'home'; show('login'); }
}));
window.addEventListener('beforeunload', event => { if (busy) event.preventDefault(); });

run(async () => {
  const fragment = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  client = createClient(await configuration());
  if (client.acceptRecovery(fragment)) show('recovery');
  else if (fragment.has('error')) { show('login'); notice('error', 'That password reset link has expired. Please request a new one.'); }
  else if (client.hasSession()) {
    if (await client.isAdmin()) await home();
    else { await client.logout(); show('login'); notice('error', 'This account cannot edit the website.'); }
  } else show('login');
});
