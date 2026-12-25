const list = /(<(ol|ul) class="(?:card-list(?: takeaway-list)?|news-headlines)"[^>]*>)([\s\S]*?)(<\/\2>)/;
const card = /<li\b[^>]*>[\s\S]*?<\/li>/g;
const articleNumber = /<a\b[^>]*\bhref="(?:\.\/|\/(?:go|shogi|renju|chess|reversi)\/(?:lessons|tactics)\/)?(\d+)\/(?:index\.html)?"/;

export function newestTakeawaysFirst(html) {
  return html.replace(list, (match, opening, _tag, body, closing) => {
    const entries = [...body.matchAll(card)];
    if (entries.length < 2 || body.replace(card, '').trim()) return match;
    const numbers = entries.map(([row]) => row.match(articleNumber)?.[1]);
    if (numbers.some(number => number === undefined)) return match;
    const ordered = entries.map(([row], index) => ({ row, number: Number(numbers[index]) }))
      .sort((a, b) => b.number - a.number);
    let index = 0;
    return opening + body.replace(card, () => ordered[index++].row) + closing;
  });
}

export function mergeTakeawayList(html, template, additions) {
  const rows = additions.join('\n');
  if (list.test(html)) {
    return newestTakeawaysFirst(html.replace(list, (_, opening, _tag, body, closing) =>
      opening + '\n' + rows + '\n' + body + closing));
  }
  const empty = /<p>まだ記事はありません。<\/p>/;
  const structure = template.match(list);
  if (!structure || !empty.test(html)) return null;
  return newestTakeawaysFirst(html.replace(empty, () => structure[1] + '\n' + rows + '\n' + structure[4]));
}
