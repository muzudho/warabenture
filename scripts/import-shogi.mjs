import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { updateCreationHistory } from './creation-history.mjs';
import { expandBoardDetails } from './shogi-board-visibility.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] || path.join(root, '../KifuwarabeShogiMaple/docs/ref'));
const dest = path.join(root, 'docs/shogi');
const trackingFile = path.join(root, 'content/shogi-import-hashes.json');
const tracking = JSON.parse(await readFile(trackingFile, 'utf8').catch(e => { if(e.code === 'ENOENT') return '{}'; throw e; }));
const hash = b => createHash('sha256').update(b.toString().replace(/\r\n/g, '\n')).digest('hex');
const pending = [];
async function walk(dir) {
  for(const e of await readdir(dir, {withFileTypes:true})) {
    const file = path.join(dir,e.name);
    if(e.isSymbolicLink()) throw new Error('Symlinks are not public article sources.');
    if(e.isDirectory()) { await walk(file); continue; }
    const rel = path.relative(source,file);
    if(!/\.(html|css|js|json|svg)$/i.test(rel)) throw new Error(`Unsupported public asset: ${rel}`);
    const raw = await readFile(file);
    let html = /\.html$/i.test(rel) ? expandBoardDetails(raw.toString('utf8')) : null;
    if (html && !html.includes('/assets/shogi-boards.css')) html = html.replace('</head>', '<link rel="stylesheet" href="/assets/shogi-boards.css"><script src="/assets/shogi-boards.js" defer></script></head>');
    const data = html === null ? raw : Buffer.from(html);
    const target = path.join(dest,rel);
    const key = rel.split(path.sep).join('/');
    const old = await readFile(target).catch(e => {if(e.code === 'ENOENT') return null; throw e;});
    if(old && hash(old)!==hash(data) && hash(old)!==tracking[key]) throw new Error(`Local edit protected: ${key}`);
    pending.push({target,key,data});
  }
}
await walk(source);
for(const {target,key,data} of pending) { await mkdir(path.dirname(target),{recursive:true}); await writeFile(target,data); tracking[key]=hash(data); }
await writeFile(trackingFile,JSON.stringify(tracking,null,2)+'\n');
await updateCreationHistory({root});
console.log(`Imported ${pending.length} public Shogi files. Existing URLs and local edits are protected.`);
