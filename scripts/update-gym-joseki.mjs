import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { parseGymDialogue, renderGymPreview, renderGymTurns } from './gym-dialogue.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] || path.join(root,
  '../KifuwarabeShogiMaple/docs/owner-muzudho/ジム寄稿_定跡.md'));
const targets = [
  { file: 'docs/dev-journal/features/joseki/index.html', portrait: '/assets/gym-dialogue-kifuwarabe.jpg' },
  { file: 'output/gym-journal/joseki-dialogue-preview.html', optional: true },
];

const manuscript = await readFile(source, 'utf8');
const article = parseGymDialogue(manuscript);
if (article.title !== '定跡' || article.author !== 'きふわらべのお父ん') {
  throw new Error('「定跡」の公開ページに対応する見出しと寄稿者名を確認してください。');
}

const updates = [];
for (const { file, portrait, optional } of targets) {
  const filename = path.join(root, file);
  const before = await readFile(filename, 'utf8').catch(error => {
    if (optional && error.code === 'ENOENT') return null;
    throw error;
  });
  if (before === null) continue;
  if (optional) {
    const after = await renderGymPreview(article);
    if (after !== before) updates.push({ filename, after });
    continue;
  }
  const list = /(<ol(?: class="gym-dialogue")? role="list" aria-label="対話">)[\s\S]*?<\/ol>(?=\s*<\/article>)/g;
  if ([...before.matchAll(list)].length !== 1) throw new Error(`対話欄が１つ必要です: ${file}`);
  const dialogue = renderGymTurns(article.turns, portrait);
  const after = before.replace(list, (_, opening) => `${opening}\n${dialogue}\n    </ol>`);
  if (after !== before) updates.push({ filename, after });
}

if (await readFile(source, 'utf8') !== manuscript) throw new Error('原稿が更新されました。もう一度実行してください。');
for (const { filename, after } of updates) {
  const temporary = `${filename}.${randomUUID()}.tmp`;
  await writeFile(temporary, after, { encoding: 'utf8', flag: 'wx' });
  try {
    await rename(temporary, filename);
  } catch (error) {
    await unlink(temporary);
    throw error;
  }
}
console.log(`「定跡」${article.turns.length}発言、${updates.length}ファイルを更新。`);
