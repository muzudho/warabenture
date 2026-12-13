import { spawnSync } from 'node:child_process';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { updateCreationHistory } from './creation-history.mjs';
import { updateArticlePagers } from './article-pagers.mjs';
import { updateCommentaryArchives } from './commentary-archives.mjs';
import { updateSelfPlayIndexes } from './self-play-indexes.mjs';
import { updateTournamentIndexes } from './tournament-indexes.mjs';
import { updateResearchPageNavigation } from './research-page-navigation.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(await readFile(path.join(root, '.deploy/vps.json'), 'utf8'));
const { host, livePath, deployPath } = config;
if (!/^[a-zA-Z0-9_.@-]+$/.test(host) || ![livePath, deployPath].every(p => /^\/[a-zA-Z0-9_./-]+$/.test(p) && !p.split('/').includes('..'))) throw new Error('Invalid deployment configuration');
const options = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=15'];
const immediate = process.argv.includes('--now'); // Explicit user-requested site fixes only; scheduled batches omit this.
const privateIntake = 'owner-muzudho/きふわらべ公式戦全局集';
function run(bin, args, input) {
  const r = spawnSync(bin, args, { cwd: root, input, encoding: 'utf8', timeout: 180000, windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`${bin}: ${r.error?.message || r.stderr || r.stdout}`);
  return r.stdout.trim();
}
async function digest(dir) {
  const h = createHash('sha256');
  async function walk(current) {
    const entries = (await readdir(current, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name, 'en'));
    for (const e of entries) {
      const file = path.join(current, e.name);
      const relative = path.relative(dir, file).split(path.sep).join('/');
      if (relative === privateIntake) continue;
      if (e.isSymbolicLink()) throw new Error('Public tree must not contain symlinks');
      if (e.isDirectory()) await walk(file);
      else { h.update(relative); h.update('\0'); h.update(await readFile(file)); h.update('\0'); }
    }
  }
  await walk(dir); return h.digest('hex');
}
await updateCommentaryArchives();
await updateSelfPlayIndexes({ root });
await updateCreationHistory();
await updateArticlePagers({ root });
await updateTournamentIndexes({ root });
await updateResearchPageNavigation({ root });
run(process.execPath, ['scripts/check-links.mjs']);
const contentHash = await digest(path.join(root, 'docs'));
const remoteState = `${deployPath}/publication.json`;
const state = JSON.parse(run('ssh', [...options, host, `if test -f ${remoteState}; then cat ${remoteState}; else echo '{}'; fi`]));
if (state.digest === contentHash) { console.log('No public changes; upload skipped.'); process.exit(0); }
if (!immediate && state.lastPublishedAt && Date.now() - Date.parse(state.lastPublishedAt) < 3600000) { console.log('Queued until one hour after the previous publication.'); process.exit(0); }
if (process.argv.includes('--check')) { console.log('Changes are ready; hourly publication is due.'); process.exit(0); }
await mkdir(path.join(root, '.deploy'), { recursive: true });
const archive = path.join(root, '.deploy/publication.tar.gz');
run('tar', ['-czf', archive, `--exclude=./${privateIntake}`, '-C', 'docs', '.']);
if (await digest(path.join(root, 'docs')) !== contentHash) throw new Error('Site changed during packaging; retry next cycle.');
const archiveHash = createHash('sha256').update(await readFile(archive)).digest('hex');
const id = Date.now().toString();
const uploaded = `${deployPath}/upload-${id}.tar.gz`;
run('scp', [...options, archive, `${host}:${uploaded}`]);
const code = `import os, json, tarfile, hashlib, pathlib, ctypes, fcntl, urllib.request, datetime
live = pathlib.Path('${livePath}')
base = live.parent
stage = base / 'batch-${id}'
archive = pathlib.Path('${uploaded}')
statefile = pathlib.Path('${remoteState}')
lock = open('${deployPath}/publication.lock', 'a')
fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
state = json.loads(statefile.read_text()) if statefile.exists() else {}
now = datetime.datetime.now(datetime.timezone.utc)
if ${immediate ? 'False' : 'True'} and state.get('lastPublishedAt') and (now - datetime.datetime.fromisoformat(state['lastPublishedAt'])).total_seconds() < 3600:
    print('Publication deferred by hourly lock')
    raise SystemExit(0)
assert live.is_dir() and not live.is_symlink(), 'Unexpected live directory'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == '${archiveHash}', 'Archive hash mismatch'
stage.mkdir()
with tarfile.open(archive) as bundle:
    for member in bundle.getmembers():
        target = (stage / member.name).resolve()
        assert target.is_relative_to(stage.resolve()), 'Archive path outside stage'
        assert member.isfile() or member.isdir(), 'Archive links / special files prohibited'
    bundle.extractall(stage, filter='data')
for file in stage.rglob('*'):
    file.chmod(0o755 if file.is_dir() else 0o644)
stage.chmod(0o755)
assert (stage / 'index.html').is_file() and (stage / 'go/index.html').is_file()
libc = ctypes.CDLL(None, use_errno=True)
def exchange():
    if libc.renameat2(-100, os.fsencode(live), -100, os.fsencode(stage), 2):
        raise OSError(ctypes.get_errno(), 'Atomic directory exchange failed')
exchange()
try:
    for relative in ('index.html', 'go/index.html'):
        request = urllib.request.Request('http://127.0.0.1/' + relative, headers={'Host': 'warabenture.com'})
        with urllib.request.urlopen(request, timeout=15) as response:
            assert response.read() == (live / relative).read_bytes(), 'HTTP verification mismatch'
    state = {'lastPublishedAt': now.isoformat(), 'digest': '${contentHash}', 'previousDirectory': str(stage)}
    temporary = statefile.with_suffix('.tmp')
    temporary.write_text(json.dumps(state), encoding='utf-8')
    os.replace(temporary, statefile)
except BaseException:
    exchange()
    raise
archive.unlink()
print(json.dumps(state))
`;
console.log(run('ssh', [...options, host, 'python3 -'], code));
await writeFile(path.join(root, '.deploy/last-publication.json'), JSON.stringify({ digest: contentHash, verifiedAt: new Date().toISOString() }, null, 2));
console.log('Published and verified. The previous site is retained on the VPS.');
