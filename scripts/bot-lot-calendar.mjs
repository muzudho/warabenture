import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export const holidaySource = 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html';
const holidayCsv = 'https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv';
const holidayFile = new URL('../content/bot-lot-japan-holidays.json', import.meta.url);
const attemptDirectory = new URL('../.deploy/bot-lot/', import.meta.url);
const attemptFile = new URL('holiday-refresh-attempt.txt', attemptDirectory);
const dayMs = 86_400_000;

export const jst = value => new Date(Date.parse(value) + 9 * 3600_000).toISOString().slice(0, 16);
export const dateKey = value => jst(value).slice(0, 10);
export const monthKey = value => jst(value).slice(0, 7).replace('-', '/');
export const monthLabel = month => month.replace('/', '年') + '月（日本時間）';
const dateValue = date => new Date(date + 'T00:00:00Z');
const dateString = value => value.toISOString().slice(0, 10);
const addDays = (date, n) => dateString(new Date(dateValue(date).getTime() + n * dayMs));

export function weekStart(date) {
  return addDays(date, -dateValue(date).getUTCDay());
}

export function accountMonth(value) {
  return weekStart(dateKey(value)).slice(0, 7).replace('-', '/');
}

// Every Sunday in the named month begins a complete Sunday-to-Saturday week.
export function calendarWeeks(month) {
  const first = month.replace('/', '-') + '-01';
  const offset = (7 - dateValue(first).getUTCDay()) % 7;
  const weeks = [];
  for (let sunday = addDays(first, offset); sunday.slice(0, 7) === first.slice(0, 7); sunday = addDays(sunday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, day) => addDays(sunday, day)));
  }
  return weeks;
}

export function calendarPeriod(month) {
  const weeks = calendarWeeks(month);
  return { weeks, start: weeks[0][0], end: weeks.at(-1).at(-1) };
}

export const shortDate = date => date.slice(5).replace('-', '/');
export const fullDate = date => date.replace('-', '年').replace('-', '月') + '日';

export async function readHolidays() {
  return JSON.parse(await readFile(holidayFile, 'utf8'));
}

export async function refreshHolidays(force = false) {
  const previous = await readHolidays();
  const today = dateKey(new Date().toISOString());
  const currentMonth = today.slice(0, 7);
  if (!force && previous.checkedMonth === currentMonth) return false;
  const attempted = await readFile(attemptFile, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  if (!force && attempted.trim() === today) return false;
  await mkdir(attemptDirectory, { recursive: true });
  await writeFile(attemptFile, today + '\n', 'utf8');
  const response = await fetch(holidayCsv, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw Error('Holiday data HTTP ' + response.status);
  const text = new TextDecoder('shift_jis', { fatal: true }).decode(await response.arrayBuffer());
  const days = {};
  for (const line of text.trim().split(/\r?\n/).slice(1)) {
    const row = /^(\d{4})\/(\d{1,2})\/(\d{1,2}),([^,\r\n]+)$/.exec(line.trim());
    if (!row) throw Error('Unexpected holiday CSV row');
    const [, year, month, day, name] = row;
    const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
    if (dateString(dateValue(date)) !== date || Object.hasOwn(days, date)) throw Error('Invalid holiday date');
    days[date] = name;
  }
  const years = Object.keys(days).map(date => Number(date.slice(0, 4)));
  if (years.length < 100 || Math.max(...years) < previous.lastYear || Math.min(...years) > previous.firstYear) {
    throw Error('Holiday CSV is incomplete');
  }
  const content = { source: holidaySource, checkedMonth: currentMonth, firstYear: Math.min(...years), lastYear: Math.max(...years), holidays: days };
  const temporary = new URL(holidayFile.href + '.' + randomUUID() + '.tmp');
  await writeFile(temporary, JSON.stringify(content, null, 2) + '\n', 'utf8');
  await rename(temporary, holidayFile);
  return true;
}
