import { readFile } from 'node:fs/promises';
import MarkdownIt from 'markdown-it';

const markdownRenderer = new MarkdownIt('commonmark', { html: false });

const speakers = new Map([
  ['お父ん', 'father'], ['きふわらべ', 'kifuwarabe'],
  ['ひよこ', 'hiyoko'], ['黒吉', 'kurokichi'],
]);

export function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function parseLegacyTurns(lines) {
  const turns = [];
  for (const [index, line] of lines.entries()) {
    const number = index + 2;
    if (!line.trim()) continue;
    const label = /^([^\s：]+)：\s*$/.exec(line);
    if (label) {
      const [, speaker] = label;
      if (!speakers.has(speaker)) throw new Error(`${number}行目の話者「${speaker}」が未登録です。`);
      turns.push({ speaker, lines: [] });
      continue;
    }
    if (!turns.length || !/^[\t \u3000]/.test(line)) {
      throw new Error(`${number}行目の書式を確認してください。`);
    }
    turns.at(-1).lines.push(escapeHtml(line.trim()));
  }
  return turns.map(({ speaker, lines }) => ({ speaker, speech: lines.length ? `<p>${lines.join('<br>\n')}</p>` : '' }));
}

export function parseGymDialogue(markdown) {
  const [heading, ...lines] = markdown.replace(/^\uFEFF/, '').split(/\r?\n/);
  const title = /^#\s+(.+?)\s*$/.exec(heading)?.[1];
  if (!title) throw new Error('1行目に「# 記事タイトル」を書いてください。');
  if (/^ジム寄稿\s*＞\s*定跡$/.test(title)) {
    const turns = parseLegacyTurns(lines);
    if (!turns.length || turns.some(turn => !turn.speech)) {
      throw new Error('話者名の下にセリフを１行以上入れてください。');
    }
    return { title: '定跡', author: 'きふわらべのお父ん', turns };
  }

  const authorLine = lines.findIndex(line => line.trim());
  const author = /^[-*]\s+寄稿\s+-\s+`([^`]+)`\s*$/.exec(lines[authorLine])?.[1];
  if (!author) throw new Error('見出しの下に「* 寄稿 - `投稿者名`」を書いてください。');

  const body = lines.slice(authorLine + 1);
  const env = {};
  const tokens = markdownRenderer.parse(body.join('\n'), env);
  const labels = [];
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || token.tag !== 'h2' || token.level !== 0) continue;
    const speaker = tokens[index + 1].content;
    const number = token.map[0] + authorLine + 3;
    if (!speakers.has(speaker)) throw new Error(`${number}行目の話者「${speaker}」が未登録です。`);
    labels.push({ index, speaker, number });
  }
  if (labels[0]?.index !== 0) throw new Error('寄稿者名の下に「## 話者名」を書いてください。');
  const turns = labels.map(({ index, speaker, number }, position) => {
    const speechTokens = tokens.slice(index + 3, labels[position + 1]?.index);
    if (!speechTokens.length) throw new Error(`${number}行目の話者名の下にセリフを書いてください。`);
    return { speaker, speech: markdownRenderer.renderer.render(speechTokens, markdownRenderer.options, env).trim() };
  });
  if (turns.some(turn => !turn.speech)) {
    throw new Error('話者名の下にセリフを１行以上入れてください。');
  }
  return { title, author, turns };
}

export function renderGymTurns(turns, portrait) {
  return turns.map(({ speaker, speech }) => {
    const face = speaker === 'きふわらべ' && portrait
      ? `<img class="face" src="${escapeHtml(portrait)}" width="80" height="80" alt="">`
      : '<span class="face face--board" aria-hidden="true"></span>';
    return `        <li class="turn ${speakers.get(speaker)}">${face}<div><p class="speaker">${speaker}</p><div class="speech">${speech}</div></div></li>`;
  }).join('\n');
}
export async function renderGymPreview({ title, author, turns }) {
  const [template, characterBoard, portrait] = await Promise.all([
    readFile(new URL('./gym-dialogue-preview.html', import.meta.url), 'utf8'),
    readFile(new URL('../docs/assets/gym-dialogue-characters.jpg', import.meta.url)),
    readFile(new URL('../docs/assets/gym-dialogue-kifuwarabe.jpg', import.meta.url)),
  ]);
  const imageData = bytes => `data:image/jpeg;base64,${bytes.toString('base64')}`;
  const slots = {
    title: escapeHtml(title),
    author: escapeHtml(author),
    characterBoard: imageData(characterBoard),
    portrait: imageData(portrait),
    dialogue: renderGymTurns(turns),
  };
  return template.replace(/{{(\w+)}}/g, (_, key) => slots[key]);
}
