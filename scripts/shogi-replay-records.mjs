export function normalizeShogiReplayRecords(html, article) {
  if (article === 'game-analysis/20261203-010004-kifuwarabe-vs-suisho5/index.html') {
    if (html.includes('id="seek" type="range" data-keyframes=')) return html;
    return html.replace('id="seek" type="range"', 'id="seek" type="range" data-keyframes="16 17 18 19 20 21 22 26"');
  }
  if (article !== 'lessons/4/index.html' || html.includes('id="lesson-4-game"')) return html;

  const records = new Map();
  const script = /<script type="application\/json" class="shogi-lesson-frames" data-replay="(opening|promotion)">([\s\S]*?)<\/script>/g;
  for (const [, id, payload] of html.matchAll(script)) records.set(id, JSON.parse(payload));
  const opening = records.get('opening');
  const promotion = records.get('promotion');
  if (!opening?.frames.length || !promotion?.frames.length
      || JSON.stringify(opening.frames.at(-1)) !== JSON.stringify(promotion.frames[0])) return html;

  const offset = opening.frames.length - 1;
  const frames = [...opening.frames, ...promotion.frames.slice(1)];
  html = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/g, figure => {
    const item = [...figure.matchAll(script)][0];
    if (!item) return figure;
    const [, id] = item;
    const initial = records.get(id).initial + (id === 'promotion' ? offset : 0);
    return figure.replace('<figure', `<figure data-replay-source="lesson-4-game" data-replay="${id}" data-origin="${initial}"`)
      .replace(script, '');
  });
  return html.replace(/promotion:(\d+)/g, (_, step) => `promotion:${offset + Number(step)}`)
    .replace('</main>', () => `<script type="application/json" id="lesson-4-game">${JSON.stringify({ frames }).replaceAll('<', '\\u003c')}</script>\n</main>`);
}
