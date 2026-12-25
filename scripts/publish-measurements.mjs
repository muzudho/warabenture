// Selective publisher for the public measurement pages; no game articles or accounting data.
import { spawnSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = await realpath(path.join(root, 'docs'));
const section = 'dev-journal/measurements';
const origin = 'https://warabenture.com';
const statusPath = `${section}/publication-status.json`;
const files = ['index.html','go-polypropylene/index.html','shogi-maple/index.html','renju-silicone/index.html','chess-blik/index.html','reversi-ebonite/index.html'].map(file => `${section}/${file}`);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const protectedText = /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_-]{20,}|file:\/\/\/|[a-z]:[\\/](?:Users|Projects|github\.com)[\\/]/i;

async function publicFile(file) {
  const url = new URL('/' + file, origin);
  url.searchParams.set('publication-check', String(Date.now()));
  const response = await fetch(url, {cache:'no-store', signal:AbortSignal.timeout(15000)});
  if (response.status === 404) return null;
  if (!response.ok || response.redirected) throw Error(`Public response ${response.status}: ${file}`);
  return Buffer.from(await response.arrayBuffer());
}
const pending = [];
for (const file of files) {
  const localPath = path.join(docs, file);
  if (await realpath(localPath) !== localPath) throw Error(`Redirected local file: ${file}`);
  const next = await readFile(localPath);
  const html = next.toString('utf8');
  const canonical = origin + '/' + file.replace(/index\.html$/, '');
  if (protectedText.test(html) || !html.includes(`<link rel="canonical" href="${canonical}">`) || !html.includes('<main')) throw Error(`Measurement page requires review: ${file}`);
  const old = await publicFile(file);
  if (!old?.equals(next)) pending.push({file, old, next});
}
console.log(`Pending measurement pages: ${pending.length}`);
for (const item of pending) console.log(item.file);
if (process.argv.includes('--check') || !pending.length) process.exit(0);

const previousStatus = await publicFile(statusPath);
const {host, livePath, deployPath} = JSON.parse(await readFile(path.join(root,'.deploy/vps.json'),'utf8'));
if (!/^[a-zA-Z0-9_.@-]+$/.test(host) || ![livePath,deployPath].every(p => /^\/[a-zA-Z0-9_./-]+$/.test(p) && !p.split('/').includes('..'))) throw Error('Invalid deployment configuration');
const updates = pending.map(({file,old,next}) => [file,old ? sha(old) : null,next.toString('base64')]);
const payload = Buffer.from(JSON.stringify({scope:'measurements',livePath,deployPath,updates,statusPath,statusHash:previousStatus ? sha(previousStatus) : null, immediate:true, interval:86400})).toString('base64');
const transaction = await readFile(path.join(root,'scripts/publish-article-batch.py'),'utf8');
const ssh = spawnSync('ssh',['-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=15',host,'python3 -'],{cwd:root,input:`payload = '${payload}'\n`+transaction,encoding:'utf8',timeout:180000,windowsHide:true});
if (ssh.error || ssh.status !== 0) throw Error(ssh.error?.message || ssh.stderr || ssh.stdout);
const result = JSON.parse(ssh.stdout);
for (const {file,next} of pending) if (!(await publicFile(file))?.equals(next)) throw Error(`Public publication mismatch: ${file}`);
const status = JSON.parse(await publicFile(statusPath));
if (status.checkedAt !== result.checkedAt || status.result !== result.result) throw Error('Public measurement publication status differs');
console.log(`Measurement publication verified: ${result.result}, ${result.checkedAt}`);