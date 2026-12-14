const statusElement = document.getElementById('news-publication-status');
const messages = {
  published: 'ワラベンチャーを更新したぜ。',
  unchanged: '目新しい内容がなく、更新はなかったぜ。',
};
const formatter = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function timeLabel(date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  const time = document.createElement('time');
  time.dateTime = date.toISOString();
  time.textContent = `${parts.year}年${parts.month}月${parts.day}日 ${parts.hour}:${parts.minute}`;
  return time;
}

async function showPublicationStatus() {
  const response = await fetch(new URL('../news/publication-status.json', import.meta.url), { cache: 'no-store' });
  if (!response.ok) throw Error('Publication status could not be loaded');
  const { checkedAt, nextCheckAt, result } = await response.json();
  if (!Object.hasOwn(messages, result)) return;
  const checked = new Date(checkedAt);
  const next = new Date(nextCheckAt);
  if (!checkedAt || !nextCheckAt || !(next > checked)) return;
  const nextLine = document.createElement('span');
  nextLine.className = 'analysis-dialogue__note';
  nextLine.append('次回の公開確認は ', timeLabel(next), ' 頃を予定しているぜ。');
  statusElement.replaceChildren(timeLabel(checked), ' - ', messages[result], nextLine);
}

showPublicationStatus().catch(() => {
  statusElement.textContent = '今は公開確認の結果を読み込めなかったぜ。';
});
