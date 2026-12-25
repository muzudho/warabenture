import { open, readdir, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const tokenFields = {
  input_tokens: '入力',
  cached_input_tokens: 'キャッシュ済み入力',
  output_tokens: '出力',
  reasoning_output_tokens: '推論',
  total_tokens: '合計',
};

const threadIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const marker = '"type":"token_count"';
const validCounts = counts => counts && Object.keys(tokenFields).every(field =>
  Number.isSafeInteger(counts[field]) && counts[field] >= 0)
  && counts.cached_input_tokens <= counts.input_tokens;
const pickCounts = counts => Object.fromEntries(Object.keys(tokenFields).map(field => [field, counts[field]]));

async function latestSessionFile() {
  const threadId = process.env.CODEX_THREAD_ID ?? process.env.CODEX_SESSION_ID;
  if (!threadIdPattern.test(threadId ?? '')) return null;
  const sessions = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
  const names = (await readdir(sessions, { recursive: true }))
    .filter(name => name.endsWith('-' + threadId + '.jsonl'));
  const files = await Promise.all(names.map(async name => ({
    name,
    modified: (await stat(path.join(sessions, name))).mtimeMs,
  })));
  files.sort((a, b) => b.modified - a.modified);
  return files.length ? path.join(sessions, files[0].name) : null;
}

// The rollout can be several gigabytes. Inspect only a bounded tail and
// extract the numeric fields of complete token-count events.
async function latestTokenEvent(file) {
  const handle = await open(file, 'r');
  try {
    const { size } = await handle.stat();
    for (const limit of [256 * 1024, 1024 * 1024, 4 * 1024 * 1024, 16 * 1024 * 1024]) {
      const length = Math.min(size, limit);
      const start = size - length;
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, start);
      const tail = buffer.subarray(0, bytesRead).toString('utf8');
      let at = tail.lastIndexOf(marker);
      while (at >= 0) {
        const left = tail.lastIndexOf('\n', at);
        const right = tail.indexOf('\n', at);
        // A line cut by the read boundary is not a complete event.
        if ((left >= 0 || start === 0) && right >= 0) {
          try {
            const event = JSON.parse(tail.slice(left + 1, right));
            const counts = event.payload?.info?.total_token_usage;
            if (event.type === 'event_msg' && event.payload.type === 'token_count'
              && validCounts(counts) && Number.isFinite(Date.parse(event.timestamp))) {
              return { source: path.basename(file), timestamp: event.timestamp, counts: pickCounts(counts) };
            }
          } catch {
            // Unrelated JSON or a partial event is ignored.
          }
        }
        at = at === 0 ? -1 : tail.lastIndexOf(marker, at - 1);
      }
      if (start === 0) break;
    }
    return null;
  } finally {
    await handle.close();
  }
}

export async function readTokenSnapshot() {
  try {
    const file = await latestSessionFile();
    return file ? await latestTokenEvent(file) : null;
  } catch {
    // Timing records remain useful even when token telemetry is unavailable.
    return null;
  }
}

export function tokenInterval(record) {
  const { tokenStart: start, tokenEnd: end } = record;
  if (!start || !end || typeof start.source !== 'string' || start.source !== end.source
    || !validCounts(start.counts) || !validCounts(end.counts)
    || !Number.isFinite(Date.parse(start.timestamp)) || !Number.isFinite(Date.parse(end.timestamp))
    || Date.parse(end.timestamp) < Date.parse(start.timestamp)
    || Object.keys(tokenFields).some(field => end.counts[field] < start.counts[field])) return null;
  return { start, end };
}

export function tokenDelta(interval) {
  return Object.fromEntries(Object.keys(tokenFields).map(field =>
    [field, interval.end.counts[field] - interval.start.counts[field]]));
}

// Merge overlapping checkpoint intervals for each session before taking
// deltas, so concurrent activities cannot inflate a period's total.
export function summarizeTokens(records) {
  const intervals = records.map(tokenInterval).filter(Boolean);
  if (!intervals.length) return null;
  const sources = new Map();
  for (const interval of intervals) {
    const source = interval.start.source;
    if (!sources.has(source)) sources.set(source, []);
    sources.get(source).push(interval);
  }
  const totals = Object.fromEntries(Object.keys(tokenFields).map(field => [field, 0]));
  const add = interval => {
    const delta = tokenDelta(interval);
    for (const field of Object.keys(tokenFields)) totals[field] += delta[field];
  };
  for (const sourceIntervals of sources.values()) {
    sourceIntervals.sort((a, b) => a.start.counts.total_tokens - b.start.counts.total_tokens);
    let current = { ...sourceIntervals[0] };
    for (const next of sourceIntervals.slice(1)) {
      if (next.start.counts.total_tokens <= current.end.counts.total_tokens) {
        if (next.end.counts.total_tokens > current.end.counts.total_tokens) current.end = next.end;
      } else {
        add(current);
        current = { ...next };
      }
    }
    add(current);
  }
  return { measured: intervals.length, counts: totals };
}
