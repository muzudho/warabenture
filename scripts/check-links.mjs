import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../docs/', import.meta.url));
async function walk(dir) { const result = []; for (const e of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) result.push(...await walk(p)); else if (p.endsWith('.html')) result.push(p); } return result; }
const files = await walk(root);
let errors = 0;
for (const file of files) {
  const html = await readFile(file, 'utf8');
  for (const [, value] of html.matchAll(/(?:href|src|data-kifu|data-commentary)="([^"<>]+)"/g)) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value)) continue;
    const url = new URL(value, 'https://check.invalid/' + path.relative(root, file).split(path.sep).join('/'));
    const target = path.join(root, decodeURIComponent(url.pathname));
    try { const s = await stat(target); if (s.isDirectory()) await stat(path.join(target, 'index.html')); }
    catch { console.error(`Broken: ${path.relative(root, file)} -> ${value}`); errors++; }
  }
}
console.log(`Checked ${files.length} HTML pages; ${errors} broken local references.`);
process.exitCode = errors ? 1 : 0;
