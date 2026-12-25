import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setArticlePlayerCharacters, setUnassignedPlayerCharacter, replacePlayerCharacter, setPlayerMateDescription, formatArticlePlayerPresentation } from './article-data.mjs';
import { availableTactics, explicitOptions, playerTacticSettings } from './player-tactics.mjs';

const docsRoot = fileURLToPath(new URL('../docs/', import.meta.url));
const sidesByGame = {
  go: ['黒', '白'],
  shogi: ['先手', '後手'],
  renju: ['黒', '白'],
  chess: ['白', '黒'],
};
const articlePath = /^(go|shogi|renju|chess)\/self-play\/\d{8}-[\w-]+\/index\.html$/;
const randomMove = /ランダム(?:ムーブ|着手)|\brandom(?:[ -]moves?)?\b/i;

function mateOnlyDepth(game, side, name, descriptions, conditions) {
  const evidence = [name, ...descriptions].filter(Boolean).map(value => value.normalize('NFKC').trim());
  // Match descriptions of the participant's actual strategy, not mentions in analysis.
  for (const value of evidence) {
    const match = /ランダム(?:ムーブ|着手)\s*(?:[+・/]|に|と)\s*(\d+|n)\s*手(?:詰め|詰み|勝ち)(?:ルーチン)?(?:のみ|だけ)?[)」』]?$/i.exec(value);
    if (match) return match[1].toLowerCase();
  }
  if (game !== 'renju') return undefined;
  // The earlier #3/#4 and #9 builds add immediate wins to the legal-move baseline.
  if (/^(?:きふわらべ(?:連珠)?)?(?:シリコン|Silicone)\s*#\s*[349]$/i.test(name?.normalize('NFKC') ?? '')) return 1;
  if (evidence.some(value => /^(?:(?:シリコン|Silicone)\s*#\s*14の?)?[「『]?即勝ち[」』]?(?:設定|のみ(?:オン)?)?$/.test(value))) return 1;
  const opponent = side === '黒' ? '白' : '黒';
  if (/即勝ちは双方オン。両狙いは双方オフ。/.test(conditions) &&
    conditions.includes(`即勝ちの受けと先回りの防御は${opponent}だけオン`)) return 1;
  // Trial 02 of the documented #14 series is immediate win only. Trial numbers
  // in other models are unrelated to these options.
  const silicone14 = /(?:シリコン|Silicone)\s*#\s*14/i;
  if (silicone14.test([name, conditions].join(' ').normalize('NFKC')) &&
    evidence.some(value => /^(?:(?:シリコン|Silicone)\s*#\s*14(?:の|・)?\s*)?試験\s*02(?:$|[（(])/.test(value))) return 1;
  return undefined;
}

function text(html) {
  return html.replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/[ \t　]+/g, ' ').trim();
}

function recordNames(record, game) {
  if (game === 'shogi') {
    return [record.match(/^N\+([^\r\n]+)/m)?.[1], record.match(/^N-([^\r\n]+)/m)?.[1]];
  }
  if (game === 'chess') {
    return ['White', 'Black'].map(color => record.match(new RegExp(`^\\[${color} "([^"]+)"\\]`, 'm'))?.[1]);
  }
  return ['PB', 'PW'].map(property => record.match(new RegExp(`\\b${property}\\[((?:\\\\.|[^\\]\\\\])*)\\]`))?.[1]
    .replace(/\\(.)/g, '$1'));
}

function recordedWinner(record, game) {
  if (game === 'chess') {
    const result = record.match(/^\[Result\s+"([^"]+)"\]/m)?.[1];
    return ({'1-0': '白', '0-1': '黒', '1/2-1/2': null})[result];
  }
  if (game === 'shogi') {
    const result = record.match(/^%(TORYO|TSUMI|KACHI|SENNICHITE|JISHOGI|[+-]ILLEGAL_ACTION)\s*$/m)?.[1];
    if (['SENNICHITE', 'JISHOGI'].includes(result)) return null;
    if (result === '+ILLEGAL_ACTION') return '後手';
    if (result === '-ILLEGAL_ACTION') return '先手';
    const turn = [...record.matchAll(/^([+-])\d{4}[A-Z]{2}\s*$/gm)].at(-1)?.[1];
    if (!turn) return undefined;
    if (result === 'TORYO' || result === 'TSUMI') return turn === '+' ? '先手' : '後手';
    if (result === 'KACHI') return turn === '+' ? '後手' : '先手';
    return undefined;
  }
  const result = record.match(/\bRE\[([^\]]*)\]/)?.[1];
  if (result && /^(?:0|Draw|Jigo)$/i.test(result)) return null;
  if (result?.startsWith('B+')) return '黒';
  if (result?.startsWith('W+')) return '白';
  return undefined;
}

function metadataWinner(metadata, game) {
  const result = metadata.split('\n').map(line => line.trim()).flatMap(line => {
    const match = /(?:^|[／/])\s*(?:対局結果|結果|勝敗|対象)\s*[：:]?\s*(.+)$/.exec(line);
    return match ? [match[1].normalize('NFKC')] : [];
  });
  const winners = new Set();
  for (const value of result) {
    if (/引き分け|千日手|持将棋|1\/2[-–−]1\/2|対局不成立/.test(value)) { winners.add(null); continue; }
    if (game === 'chess') {
      if (/(?:^|[^\d/])1[-–−]0(?![\d/])/.test(value)) winners.add('白');
      if (/(?:^|[^\d/])0[-–−]1(?![\d/])/.test(value)) winners.add('黒');
    }
    const sides = sidesByGame[game].join('|');
    const expression = new RegExp(`(${sides})(?:の|が)?(?:\\d+(?:\\.\\d+)?(?:点|目)(?:半)?|五連|チェックメイト|中押し|時間切れ|反則|不戦|\\d+手目?[^、。]{0,14}?で|[^、。]{0,18}?#で)?勝(?:ち|利)`, 'g');
    for (const match of value.matchAll(expression)) winners.add(match[1]);
    const loss = new RegExp(`(${sides})(?:の)?(?:反則|時間切れ|不戦)負け`).exec(value);
    if (loss) winners.add(sidesByGame[game].find(side => side !== loss[1]));
  }
  return winners.size === 1 ? [...winners][0] : undefined;
}

async function primaryRecord(directory, game) {
  const extension = game === 'shogi' ? 'csa' : game === 'chess' ? 'pgn' : 'sgf';
  const files = (await readdir(directory)).filter(file => file.endsWith('.' + extension));
  const filename = ['game', 'actual', 'replay'].map(base => base + '.' + extension).find(file => files.includes(file))
    ?? (files.length === 1 ? files[0] : null);
  return filename ? readFile(path.join(directory, filename), 'utf8') : '';
}

function sideDescription(metadata, side) {
  const pattern = new RegExp(`(?:^|[\\s、。])${side}(?:は|[：:])?\\s*([^、。\\n]+)`, 'g');
  return [...metadata.matchAll(pattern)].map(match => match[1].trim());
}

function sideStrategyDescriptions(metadata, side, opponent) {
  const pattern = new RegExp(`(?:^|[\\s、。／/])${side}(?:は|[：:])?\\s*([^。\\n]+?)(?=\\s*[、／/]\\s*${opponent}|。|\\n|$)`, 'g');
  return [...metadata.matchAll(pattern)].map(match => match[1].trim());
}

function explicitParticipant(metadata, side, otherSide) {
  const rows = metadata.split('\n').filter(line => /^対局(?:者|相手)\s*[：:]?/.test(line));
  const pattern = new RegExp(`(?:^|[／/、]\\s*)${side}(?:は|[：:])?\\s*(.+?)(?=\\s*[／/、]\\s*${otherSide}|$)`);
  for (const row of rows) {
    const body = row.replace(/^対局(?:者|相手)\s*[：:]?\s*/, '');
    const name = body.match(pattern)?.[1]?.trim();
    if (name && !/^[・、と]/.test(name) && !name.includes('。')) return name;
  }
  return undefined;
}

function legacyNames(html, metadata, game) {
  if (game === 'shogi') {
    return ['sente', 'gote'].map(side => html.match(new RegExp(`data-shogi-${side}="([^"]+)"`))?.[1]);
  }
  if (game === 'go' && metadata.includes('ポリプロピレン同士')) return ['ポリプロピレン', 'ポリプロピレン'];
  if (game === 'go' && /対局者\s*[：:]?\s*餡子詰めルール研究用プログラム/.test(metadata)) {
    return ['餡子詰めルール研究用プログラム', '餡子詰めルール研究用プログラム'];
  }
  return [];
}

export async function identifySelfPlayPlayers(html, file, docs = docsRoot) {
  const match = articlePath.exec(file);
  if (!match) return null;
  const game = match[1];
  const sides = sidesByGame[game];
  const panel = html.match(/<section\b[^>]*class="article-data"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
  const metadata = text(panel.replace(/<!-- article-players:start -->[\s\S]*?<!-- article-players:end -->/, '')).split('\n').map(line => line.trim()).join('\n');
  // Restrict random-move detection to the player/condition fields rather than
  // interpreting an article's discussion of hypothetical random play.
  const conditions = metadata.split('\n').map(line => line.trim())
    .filter(line => /^対局(?:者|相手|条件|　| |[：:])/.test(line)).join('\n');
  const strategyConditions = metadata.split('\n').map(line => line.trim())
    .filter(line => /^(?:対局(?:者|相手|条件|　| |[：:])|条件)/.test(line)).join('\n');
  const record = await primaryRecord(path.join(docs, path.dirname(file)), game);
  const available = await availableTactics(docs, game);
  const names = recordNames(record, game);
  const recordResult = recordedWinner(record, game);
  const articleResult = metadataWinner(metadata, game);
  const winner = recordResult !== undefined && articleResult !== undefined && recordResult !== articleResult
    ? null : recordResult !== undefined ? recordResult : articleResult;
  const legacy = legacyNames(html, metadata, game);
  const players = sides.map((side, index) => {
    const explicit = explicitParticipant(metadata, side, sides[1 - index]);
    const descriptions = sideDescription(conditions, side);
    const recorded = explicitOptions(record, game, side);
    const isRandom = randomMove.test(names[index] ?? '') || descriptions.some(value => randomMove.test(value))
      || randomMove.test(explicit ?? '') || recorded.get('random-move') === true;
    let name = explicit ?? names[index]?.trim() ?? legacy[index];
    if (!name || name === '?') name = null;
    if (name && isRandom && !randomMove.test(name)) name += '（ランダムムーブ）';
    const beginner = game === 'shogi' && ['KeepCornerLances', 'AdvanceCentralPawns', 'AvoidImmediateCapture'].every(option => recorded.get(option) === true);
    const recordedMate = isRandom && (recorded.get('ImmediateMateFirstPass') === true || (game === 'renju' && recorded.get('ImmediateWin') === true));
    if (beginner) return recordedMate ? { side, name, character: 'sukonbushi', mateDepth: 1 } : { side, name, character: 'warabemochi' };
    const mateDepth = mateOnlyDepth(game, side, name, descriptions, conditions) ?? (recordedMate ? 1 : undefined);
    if (mateDepth !== undefined) return { side, name, character: 'tsumerandamushi', mateDepth };
    return { side, name, character: isRandom ? 'randamushi' : 'unassigned' };
  });
  // This recorded match has no player tags. Its article explicitly records
  // the settings of both participants, which are all that can be attributed.
  if (game === 'renju' && players.every(player => !player.name)
    && /黒はランダムムーブ、白は即勝ちのみオン/.test(text(html))) {
    players[0] = { side: '黒', name: 'ランダムムーブ', character: 'randamushi' };
    players[1] = { side: '白', name: '即勝ちのみオン', character: 'tsumerandamushi', mateDepth: 1 };
  }
  if (players.every(player => !player.name)) return null;
  return players.map(player => ({ ...player, name: player.name ?? '対局者名の記録なし', winner: player.side === winner, game,
    ...playerTacticSettings({record, game, side: player.side, available, evidence: [player.name ?? '', ...sideStrategyDescriptions(strategyConditions, player.side, sides.find(side => side !== player.side))]}),
  }));
}

export async function addSelfPlayPlayerCharacters(html, file, docs = docsRoot, { allowTsumerandamushi = true, allowRandamushi = true, allowSukonbushi = true } = {}) {
  if (!articlePath.test(file)) return html;
  const players = await identifySelfPlayPlayers(html, file, docs);
  if (!players) return html;
  if (!allowTsumerandamushi) {
    for (const player of players) if (player.character === 'tsumerandamushi') {
      const fallback = allowSukonbushi ? 'sukonbushi' : 'unassigned';
      html = replacePlayerCharacter(html, player.side, 'tsumerandamushi', fallback);
      player.character = fallback;
    }
  }
  if (!allowRandamushi) {
    for (const player of players) if (player.character === 'randamushi') {
      html = replacePlayerCharacter(html, player.side, 'randamushi', 'unassigned');
      player.character = 'unassigned';
    }
  }
  if (!html.includes('<!-- article-players:start -->')) return setArticlePlayerCharacters(html, players);
  for (const player of players) {
    if (player.character === 'tsumerandamushi') {
      html = replacePlayerCharacter(html, player.side, 'sukonbushi', player.character);
    }
    if (player.character === 'tsumerandamushi' || player.character === 'sukonbushi') {
      html = setUnassignedPlayerCharacter(html, player.side, player.character);
      html = setPlayerMateDescription(html, player.side, player.mateDepth, player.character);
    }
    if (player.character === 'randamushi') {
      html = replacePlayerCharacter(html, player.side, 'warabemochi', 'randamushi');
      html = setUnassignedPlayerCharacter(html, player.side, 'randamushi');
    }
    if (player.character === 'warabemochi') html = setUnassignedPlayerCharacter(html, player.side, 'warabemochi');
  }
  return formatArticlePlayerPresentation(html, players);
}

export async function updateSelfPlayPlayerCharacters({ docs = docsRoot, check = false } = {}) {
  let updated = 0;
  for (const game of Object.keys(sidesByGame)) {
    const directory = path.join(docs, game, 'self-play');
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isDirectory() || !/^\d{8}-[\w-]+$/.test(entry.name)) continue;
      const file = `${game}/self-play/${entry.name}/index.html`;
      const absolute = path.join(docs, file);
      const html = await readFile(absolute, 'utf8').catch(error => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (html === null) continue;
      const next = await addSelfPlayPlayerCharacters(html, file, docs);
      if (next === html) continue;
      console.log(file);
      if (!check) await writeFile(absolute, next);
      updated++;
    }
  }
  return updated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Self-play articles with new player portraits: ${await updateSelfPlayPlayerCharacters({ check: process.argv.includes('--check') })}`);
}
