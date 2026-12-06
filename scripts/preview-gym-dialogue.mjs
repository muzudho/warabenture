import { mkdir, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { parseGymDialogue, renderGymPreview } from './gym-dialogue.mjs';

async function main() {
  const [input, output, ...extra] = process.argv.slice(2);
  if (!input || extra.length) {
    throw new Error('使い方: npm run preview:gym-dialogue -- <原稿.md> [出力.html]');
  }
  const source = await realpath(input);
  const previewDir = fileURLToPath(new URL('../output/gym-journal/', import.meta.url));
  const target = path.resolve(output ?? path.join(previewDir, `${path.parse(input).name}-preview.html`));
  if (path.extname(source).toLowerCase() !== '.md' || path.extname(target).toLowerCase() !== '.html') {
    throw new Error('入力に .md、出力に .html を指定してください。');
  }
  const article = parseGymDialogue(await readFile(source, 'utf8'));
  const html = await renderGymPreview(article);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, html, { encoding: 'utf8', flag: 'wx' });
  try {
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary);
    throw error;
  }
  console.log(`「${article.title}」${article.turns.length}発言のプレビューを出力しました。\n${target}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
