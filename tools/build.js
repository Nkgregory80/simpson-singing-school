import { cp, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const file of await readdir('.')) {
  if (/\.(html|css|txt|xml)$/.test(file) || ['assets', 'admin', 'cms', 'script.js'].includes(file)) {
    await cp(file, `dist/${file}`, { recursive: true });
  }
}
