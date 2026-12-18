import { createHash } from 'node:crypto';
import { readFile, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, relative, isAbsolute, sep } from 'node:path';

const version = '0.4.0';
const expectedSha256 = '28d138b7a1a29cfbdff201f6a33215d44d05833497b5307e9afd85eb47c3f723';
const folder = fileURLToPath(new URL('../docs/assets/vendor/', import.meta.url));
const target = join(folder, 'kifuwarabe-studio-' + version);
const archive = process.argv[2];
if (!archive) throw Error('使用方法: node scripts/import-kifuwarabe-studio.mjs <配布版ZIP>');
const zip = await readFile(archive);
if (createHash('sha256').update(zip).digest('hex') !== expectedSha256) {
  throw Error('Kifuwarabe Studio v' + version + ' のZIPとSHA-256が一致しません。');
}
const existing = await stat(target).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (existing) throw Error('取り込み先が既にあります: ' + target);

const staging = await mkdtemp(join(folder, '.kifuwarabe-studio-'));
try {
  const result = spawnSync('tar', ['-xf', archive, '--strip-components', '1', '-C', staging], { stdio: 'inherit' });
  if (result.error || result.status !== 0) throw result.error ?? Error('ZIPを展開できませんでした。');
  for (const game of ['chess', 'go', 'renju', 'shogi']) {
    await stat(join(staging, game, 'config.js'));
    await stat(join(staging, game, 'img', 'title.png'));
    await stat(join(staging, game, 'img', 'ATTRIBUTION.html'));
  }
  await stat(join(staging, 'shared', 'studio.js'));
  await rename(staging, target);
} finally {
  const location = relative(folder, staging);
  if (location.startsWith('.kifuwarabe-studio-') && !isAbsolute(location) && !location.includes(sep)) {
    await rm(staging, { recursive: true, force: true });
  }
}
console.log('Kifuwarabe Studio v' + version + ' → ' + target);
