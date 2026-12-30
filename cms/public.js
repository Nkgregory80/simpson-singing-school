import { configuration, createClient } from './client.js';

export function applyWording(root, rows) {
  const wording = new Map(rows.map(row => [row.key, row.value]));
  for (const element of root.querySelectorAll('[data-editable]')) {
    if (wording.has(element.dataset.editable)) {
      element.textContent = wording.get(element.dataset.editable);
      element.style.whiteSpace = 'pre-line';
    }
  }
}

export function renderGallery(root, posts, client) {
  root.replaceChildren();
  for (const post of posts) {
    const article = document.createElement('article');
    article.className = 'gallery-update';
    if (post.title) {
      const heading = document.createElement('h3');
      heading.textContent = post.title;
      article.append(heading);
    }
    if (post.body) {
      const text = document.createElement('p');
      text.textContent = post.body;
      article.append(text);
    }
    if (post.media_path) {
      const video = post.media_type === 'video';
      const media = document.createElement(video ? 'video' : 'img');
      media.src = client.publicUrl(post.media_path);
      if (video) Object.assign(media, { controls: true, playsInline: true, preload: 'metadata' });
      else Object.assign(media, { alt: post.alt || post.title || 'News from Simpson Singing School', loading: 'lazy' });
      article.append(media);
    }
    root.append(article);
  }
}

async function load() {
  try {
    const client = createClient(await configuration());
    const [wording, posts] = await Promise.all([
      client.request('/rest/v1/site_wording?select=key,value'),
      client.request('/rest/v1/gallery_posts?select=*&order=created_at.desc'),
    ]);
    applyWording(document, wording);
    renderGallery(document.getElementById('gallery-updates'), posts, client);
  } catch (error) {
    // The original site and gallery remain usable if the service is not configured or unavailable.
    console.error('Could not load website updates:', error);
  }
}

if (typeof document !== 'undefined') load();
