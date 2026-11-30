import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '-z'], { encoding:'utf8', maxBuffer:16*1024*1024 }).split('\0').filter(Boolean);
const patterns = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  /\bsk-proj-[A-Za-z0-9_-]{20,}/
];
// Optional local-only denylist. Do not embed private hostnames in this public checker.
const privateConfig = '.deploy/audit-patterns.json';
const privateStrings = existsSync(privateConfig) ? JSON.parse(readFileSync(privateConfig, 'utf8')) : [];
for (const file of files) {
  assert(!/^(?:\.deploy|\.ssh|node_modules)\//.test(file), `Private directory staged: ${file}`);
  assert(!/^\.env(?:\.|$)/.test(file) || file === '.env.example', `Environment file staged: ${file}`);
  const data = execFileSync('git', ['show', `:${file}`], { maxBuffer:32*1024*1024 });
  assert(data.length <= 10*1024*1024, `Large Git blob: ${file}. Configure Git LFS before committing.`);
  const text = data.toString('utf8');
  for (const pattern of patterns) assert(!pattern.test(text), `Review sensitive content in ${file}`);
  for (const literal of privateStrings) assert(!text.toLowerCase().includes(literal.toLowerCase()), `Review private deployment details in ${file}`);
}
console.log(`Checked ${files.length} staged files: no detected private connection data / credentials or oversized Git blobs.`);
