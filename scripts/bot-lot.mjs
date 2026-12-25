import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSiteNavigation } from './site-navigation.mjs';
import { readTokenSnapshot, tokenFields, tokenInterval, tokenDelta, summarizeTokens } from './bot-lot-token-usage.mjs';
import { accountMonth, calendarPeriod, dateKey, fullDate, holidaySource, jst, monthKey, monthLabel, readHolidays, refreshHolidays, shortDate } from './bot-lot-calendar.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const ledger = path.join(root, '.deploy/bot-lot');
const base = 'dev-journal/bot-lot';
const categories = {
  match: '対局',
  read: '対局記録の読取',
  research: '自由研究',
  writing: '記事執筆',
  publish: '公開',
  engine: '思考エンジン改善',
  operations: '運営改善',
  accounting: '計測・集計',
};
const games = { go: '囲碁', shogi: '将棋', renju: '連珠', chess: 'チェス', shared: '' };
const outcomes = { done: '完了', skipped: '見送り', failed: '失敗', interrupted: '中断' };
const baseline = {
  category: 'operations',
  game: 'shared',
  startedAt: '2026-12-19T04:22:00.000Z',
  title: '公園管理日誌を開設',
  outcome: 'done',
};
const iso = () => new Date().toISOString();
const timeLabel = value => {
  const [date, time] = jst(value).split('T');
  return date.replace('-', '年').replace('-', '月') + '日 ' + time;
};
const duration = seconds => seconds === null ? '未計測' : seconds < 60 ? `${Math.round(seconds)}秒` : `${(seconds / 60).toFixed(1)}分`;
const number = value => value.toLocaleString('ja-JP');
const elapsedSeconds = records => {
  const measured = records.filter(record => record.endedAt);
  return measured.length ? measured.reduce((sum, record) => sum + (Date.parse(record.endedAt) - Date.parse(record.startedAt)) / 1000, 0) : null;
};
const tokenText = usage => usage ? number(usage.counts.total_tokens) : '—';
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function saveRecord(id, record) {
  await mkdir(ledger, { recursive: true });
  const file = path.join(ledger, id + '.json');
  const temp = file + '.' + randomUUID() + '.tmp';
  await writeFile(temp, JSON.stringify(record) + '\n', { flag: 'wx' });
  await rename(temp, file);
}

async function start(category, game = 'shared') {
  if (!Object.hasOwn(categories, category) || !Object.hasOwn(games, game)) {
    throw Error('Unknown activity category or game');
  }
  const id = randomUUID();
  const startedAt = iso();
  const tokenStart = await readTokenSnapshot();
  await saveRecord(id, { category, game, startedAt, tokenStart });
  return id;
}

async function finish(id, outcome) {
  if (!idPattern.test(id) || !Object.hasOwn(outcomes, outcome)) throw Error('Invalid record ID or outcome');
  const record = JSON.parse(await readFile(path.join(ledger, id + '.json'), 'utf8'));
  if (record.endedAt) return;
  record.endedAt = iso();
  if (Date.parse(record.endedAt) < Date.parse(record.startedAt)) throw Error('System clock moved backwards');
  record.outcome = outcome;
  record.tokenEnd = await readTokenSnapshot();
  await saveRecord(id, record);
}

async function readRecords() {
  await mkdir(ledger, { recursive: true });
  const records = [baseline];
  for (const name of await readdir(ledger)) {
    if (!name.endsWith('.json') || !idPattern.test(name.slice(0, -5))) continue;
    const record = JSON.parse(await readFile(path.join(ledger, name), 'utf8'));
    if (!Object.hasOwn(categories, record.category) || !Object.hasOwn(games, record.game)
      || !Number.isFinite(Date.parse(record.startedAt))
      || (record.endedAt && (!Object.hasOwn(outcomes, record.outcome)
        || !Number.isFinite(Date.parse(record.endedAt)) || Date.parse(record.endedAt) < Date.parse(record.startedAt)))) {
      throw Error('Invalid activity record');
    }
    // Only allowlisted fields are consumed by the public renderer.
    records.push({
      category: record.category, game: record.game, startedAt: record.startedAt,
      endedAt: record.endedAt, outcome: record.outcome,
      tokenStart: record.tokenStart, tokenEnd: record.tokenEnd,
    });
  }
  return records.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function entry(record, showCost) {
  const label = games[record.game];
  const seconds = record.endedAt ? (Date.parse(record.endedAt) - Date.parse(record.startedAt)) / 1000 : null;
  const status = record.outcome ? outcomes[record.outcome] : '終了未記録';
  const interval = tokenInterval(record);
  const tokens = interval ? tokenDelta(interval) : null;
  const tokenDetails = tokens
    ? `<p class="bot-lot-token-detail">${Object.entries(tokenFields).map(([field, label]) => `${label} ${number(tokens[field])}`).join(' ／ ')} トークン</p>`
    : '<p class="bot-lot-token-detail">Codexトークン数 未計測</p>';
  const details = showCost
    ? `<p>所要時間 ${duration(seconds)} ／ クレジット 未計測</p>${tokenDetails}`
    : record.endedAt ? `<p>終了 ${timeLabel(record.endedAt)} ／ ${status}</p>` : `<p>${status}</p>`;
  return `<div class="bot-lot-entry">
        <span class="gym-date"><time datetime="${escapeHtml(record.startedAt)}">${timeLabel(record.startedAt)}</time> ／ ${categories[record.category]}</span>
        <strong>${escapeHtml(record.title ?? (label ? label + 'の' : '') + categories[record.category])}</strong>
        ${showCost ? '<p>' + status + '</p>' : ''}
        ${details}
      </div>`;
}

function totals(records) {
  const row = (label, items, total = false) => {
    const measured = items.filter(r => r.endedAt);
    const sum = measured.reduce((seconds, r) => seconds + (Date.parse(r.endedAt) - Date.parse(r.startedAt)) / 1000, 0);
    const usage = summarizeTokens(items);
    return `<tr${total ? ' class="bot-lot-total"' : ''}><th scope="row">${label}</th><td>${items.length}</td><td>${measured.length}</td><td>${measured.length ? duration(sum) : '—'}</td><td>${measured.length ? duration(sum / measured.length) : '—'}</td><td>${tokenText(usage)}</td></tr>`;
  };
  return `<div class="bot-lot-table-wrap">
        <table class="bot-lot-table">
          <thead><tr><th scope="col">活動</th><th scope="col">記録数</th><th scope="col">計測数</th><th scope="col">合計時間</th><th scope="col">平均時間</th><th scope="col">合計トークン</th></tr></thead>
          <tbody>${Object.entries(categories).map(([key, label]) => row(label, records.filter(r => r.category === key))).join('\n')}</tbody>
          <tfoot>${row('合計', records, true)}</tfoot>
        </table>
      </div>`;
}

function calendarSummary(month, records, holidays) {
  const { weeks, start, end } = calendarPeriod(month);
  const stat = items => {
    const elapsed = elapsedSeconds(items);
    const usage = summarizeTokens(items);
    return `<span class="bot-lot-day-time">${elapsed === null ? '—' : duration(elapsed)}</span><span class="bot-lot-day-tokens">${tokenText(usage)}</span>`;
  };
  const rows = weeks.map((days, index) => {
    const items = records.filter(record => days.includes(dateKey(record.startedAt)));
    const cells = days.map((date, weekday) => {
      const holiday = holidays.holidays[date];
      const year = Number(date.slice(0, 4));
      const dayClass = holiday || weekday === 0 ? ' bot-lot-day-holiday' : weekday === 6 ? ' bot-lot-day-saturday' : '';
      const unverified = year < holidays.firstYear || year > holidays.lastYear;
      const dayRecords = items.filter(record => dateKey(record.startedAt) === date);
      return `<td class="bot-lot-day${dayClass}"><strong>${shortDate(date)}</strong>${holiday ? `<span class="bot-lot-holiday-name">${escapeHtml(holiday)}</span>` : unverified ? '<span class="bot-lot-holiday-name">祝日未確認</span>' : ''}${stat(dayRecords)}</td>`;
    }).join('');
    return `<tr><th scope="row">第${index + 1}週</th>${cells}<td class="bot-lot-week-total">${stat(items)}</td></tr>`;
  }).join('\n');
  const tokenRows = weeks.map((days, index) => {
    const items = records.filter(record => days.includes(dateKey(record.startedAt)));
    const usage = summarizeTokens(items);
    const values = Object.keys(tokenFields).map(field => `<td>${usage ? number(usage.counts[field]) : '—'}</td>`).join('');
    const uncached = usage ? number(usage.counts.input_tokens - usage.counts.cached_input_tokens) : '—';
    return `<tr><th scope="row">第${index + 1}週</th><td>${usage?.measured ?? 0}/${items.length}</td>${values}<td>${uncached}</td></tr>`;
  }).join('\n');
  return `<section aria-labelledby="bot-lot-calendar-title">
      <h2 id="bot-lot-calendar-title">週別の集計</h2>
      <p class="bot-lot-period"><strong>${weeks.length}週間（${weeks.length * 7}日間）</strong>　${fullDate(start)} ～ ${fullDate(end)}</p>
      <p class="bot-lot-note">各日の上段が所要時間、下段が合計トークン数です。活動の開始日で集計します。</p>
      <div class="bot-lot-table-wrap">
        <table class="bot-lot-table bot-lot-calendar">
          <thead><tr><th scope="col">週</th><th scope="col" class="bot-lot-day-holiday">日</th><th scope="col">月</th><th scope="col">火</th><th scope="col">水</th><th scope="col">木</th><th scope="col">金</th><th scope="col" class="bot-lot-day-saturday">土</th><th scope="col">週合計</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="bot-lot-note">祝日・休日は<a href="${holidaySource}">内閣府の公表情報</a>（${holidays.checkedMonth.replace('-', '年')}月確認）を使用しています。</p>
      <h3>週別トークン数の内訳</h3>
      <div class="bot-lot-table-wrap">
        <table class="bot-lot-table bot-lot-token-table">
          <thead><tr><th scope="col">週</th><th scope="col">計測/記録</th>${Object.values(tokenFields).map(label => `<th scope="col">${label}</th>`).join('')}<th scope="col">非キャッシュ入力</th></tr></thead>
          <tbody>${tokenRows}</tbody>
        </table>
      </div>
    </section>`;
}

function monthlyTokenSummary(records) {
  const usage = summarizeTokens(records);
  const value = field => usage ? number(usage.counts[field]) : '未計測';
  const rows = Object.entries(tokenFields).map(([field, label]) => `<tr><th scope="row">${label}トークン</th><td>${value(field)}</td></tr>`).join('\n');
  const uncached = usage ? number(usage.counts.input_tokens - usage.counts.cached_input_tokens) : '未計測';
  return `<section aria-labelledby="bot-lot-credit-summary">
      <h2 id="bot-lot-credit-summary">Codexの使用量</h2>
      <p class="bot-lot-note">トークン計測 ${usage?.measured ?? 0} 件 ／ 活動記録 ${records.length} 件</p>
      <div class="bot-lot-table-wrap"><table class="bot-lot-table"><tbody>
        ${rows}
        <tr><th scope="row">キャッシュされていない入力トークン</th><td>${uncached}</td></tr>
        <tr><th scope="row">プラン使用量（活動別）</th><td>未計測</td></tr>
        <tr><th scope="row">クレジット消費量（活動別）</th><td>未計測</td></tr>
      </tbody></table></div>
      <p class="bot-lot-note">ボットロットの活動の開始・終了時に得られたCodexセッションの累積トークン数の差分です。キャッシュ済み入力は入力の内訳です。重複する計測区間は同一の集計内で一度だけ数えます。活動別トークン数には並行作業の共通区間が含まれることがあります。</p>
    </section>`;
}

const labels = { journal: '黒吉のボットロット公園管理日誌', accounts: '黒吉のボットロット運営帳簿' };

function monthlyPage(section, month, records, holidays, relatedMonths) {
  const accounts = section === 'accounts';
  const other = accounts ? 'journal' : 'accounts';
  const title = labels[section];
  const heading = monthLabel(month);
  const related = relatedMonths.map(relatedMonth => `<a href="/${base}/${other}/${relatedMonth}/">${monthLabel(relatedMonth)}の${accounts ? '管理日誌' : '運営帳簿'}</a>`).join(' ／ ');
  const entries = records.map(record => entry(record, accounts)).join('\n');
  const contents = accounts ? `
    ${calendarSummary(month, records, holidays)}
    <section aria-labelledby="bot-lot-cost-summary">
      <h2 id="bot-lot-cost-summary">活動別の集計</h2>
      ${totals(records)}
      <p class="bot-lot-note">計測数は終了時刻が記録された活動の件数です。— は実測値がまだないことを示します。並行作業の時間は重複して集計されます。</p>
    </section>
    ${monthlyTokenSummary(records)}
    <section aria-labelledby="bot-lot-cost-details">
      <h2 id="bot-lot-cost-details">活動ごとの記録</h2>
      ${entries}
    </section>` : `
    <section aria-labelledby="bot-lot-log">
      <h2 id="bot-lot-log">活動記録</h2>
      ${entries}
    </section>`;
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${heading} | ${title} | ワラベンチャー</title>
  <link rel="canonical" href="https://warabenture.com/${base}/${section}/${month}/">
  <link rel="stylesheet" href="/assets/portal.css">
  <link rel="stylesheet" href="/assets/gym-journal.css">
  <link rel="stylesheet" href="/assets/bot-lot.css">
</head>
<body class="gym-page">
<main class="wrap">
  <article class="gym-book">
    <h1>${heading}</h1>
    <p class="intro">${title}</p>
    ${related ? `<p>${related}</p>` : ''}
    ${contents}
  </article>
</main>
</body>
</html>
`;
}

async function updatePage(file, html) {
  const filename = path.join(root, 'docs', file);
  await mkdir(path.dirname(filename), { recursive: true });
  const next = formatSiteNavigation(html, file);
  const old = await readFile(filename, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (old === next) return;
  const temp = filename + '.' + randomUUID() + '.tmp';
  await writeFile(temp, next, 'utf8');
  await rename(temp, filename);
}

async function build() {
  const records = await readRecords();
  const holidays = await readHolidays();
  const now = iso();
  const monthKeys = { journal: monthKey, accounts: accountMonth };
  const monthsBySection = Object.fromEntries(Object.entries(monthKeys).map(([section, key]) =>
    [section, [...new Set([key(now), ...records.map(record => key(record.startedAt))])].sort().reverse()]));
  for (const section of Object.keys(labels)) {
    const months = monthsBySection[section];
    const key = monthKeys[section];
    const other = section === 'accounts' ? 'journal' : 'accounts';
    for (const month of months) {
      const file = `${base}/${section}/${month}/index.html`;
      const monthRecords = records.filter(record => key(record.startedAt) === month);
      const relatedMonths = [...new Set(monthRecords.map(record => monthKeys[other](record.startedAt)))].sort();
      if (monthsBySection[other].includes(month) && !relatedMonths.includes(month)) relatedMonths.push(month);
      await updatePage(file, monthlyPage(section, month, monthRecords, holidays, relatedMonths));
    }
    const file = `${base}/${section}/index.html`;
    const html = await readFile(path.join(root, 'docs', file), 'utf8');
    const list = /(<ul class="gym-index">)[\s\S]*?(<\/ul>)/;
    if (!list.test(html)) throw Error('Missing month list: ' + file);
    const links = months.map(month => `        <li><a class="bot-lot-month-link" href="${month}/"><img src="/assets/bot-lot-icon.png" width="32" height="32" alt="">${monthLabel(month)}</a>${section === 'accounts' ? ` <span class="bot-lot-note">（${calendarPeriod(month).weeks.length}週間）</span>` : ''}</li>`).join('\n');
    await updatePage(file, html.replace(list, (_, first, last) => first + '\n' + links + '\n      ' + last));
  }
  console.log(`Bot Lot: ${records.length} activities, ${monthsBySection.accounts.length} accounting months.`);
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'start': console.log(await start(...args)); break;
  case 'finish': await finish(...args); break;
  case 'build': await build(); break;
  case 'refresh-holidays': console.log(await refreshHolidays(args.includes('--force')) ? 'Holiday data updated.' : 'Holiday data is current.'); break;
  default: throw Error('Usage: bot-lot.mjs start <category> [game] | finish <id> <done|skipped|failed|interrupted> | build | refresh-holidays [--force]');
}
