import { readdir } from 'node:fs/promises';
import path from 'node:path';

// Option identifiers correspond to the documented research articles.
const optionTactics = {
  go: { AvoidFutileEndgameExtensions: 51, AvoidFutileConnections: 52, PreserveUrgentCaptureOnTimeout: 53, AvoidSealedLibertyFills: 54, AvoidUnmotivatedEdgeMoves: 58, AvoidFillingLivingSinglePointEyes: 59 },
  shogi: { ImmediateMateFirstPass: 6, AvoidImmediateMateOnTimeout: 7, AvoidPerpetualCheckLoss: 8, ScoreQuietFourfoldRepetition: 9, ReviewBishopExchange: 10, CheckForcedMateInThree: 11, CheckTwoReplyMateInThree: 11, KeepCornerLances: 12, AdvanceCentralPawns: 13, AvoidImmediateCapture: 14, PreferCaptures: 15, PreferPromotions: 16 },
  renju: { DoubleThreat: 1, PreemptiveDefense: 2, ContinuousFour: 3, PreferShortContinuousFour: 4, ExtendContinuousFour: 5 },
  chess: { AvoidImmediateMateAtDepthOne: 1, QuietPawnMateInTwo: 2, AvoidMateInTwoWhenInCheck: 3, AvoidCheckingMateInTwo: 4, CaptureQuiescence: 5, ScoreFivefoldRepetition: 6, DeepQueenCaptureReview: 7, CheckingQueenThreatReview: 8, AvoidFivefoldReplyAtDepthOne: 9, CheckingMateInThree: 10, QuietMajorEndgameMateInTwo: 11 },
};

const sideKeys = { 黒: 'black', 白: 'white', 先手: 'sente', 後手: 'gote' };

export const tacticReferencePattern = /作戦\s*([#＃]?\s*[0-9０-９]+(?:\s*[・/／]\s*[#＃]?\s*[0-9０-９]+)*)\s*(オン|オフ|有効|無効)/g;

function normalizedSwitch(value) {
  if (/^(?:true|on|オン|有効)$/i.test(value)) return true;
  if (/^(?:false|off|オフ|無効)$/i.test(value)) return false;
  return undefined;
}

function noteLines(record, game, side) {
  const key = sideKeys[side];
  const source = [];
  if (game === 'shogi') {
    for (const match of record.matchAll(/^\$NOTE:(.*)$/gm)) source.push(match[1].replace(/\\([n\\])/g, (_, char) => char === 'n' ? '\n' : '\\'));
    for (const match of record.matchAll(/^'\s*(EngineOptions v1 .*)$/gm)) source.push(match[1]);
  } else if (game === 'chess') {
    const tag = key === 'white' ? 'WhiteEngineOptions' : 'BlackEngineOptions';
    const tagged = record.match(new RegExp(`^\\[${tag}\\s+"([^"]*)"\\]`, 'm'))?.[1];
    if (tagged) source.push(`EngineOptions v1 ${key}: ${tagged}`);
    const opening = record.replace(/^(?:\s*\[[^\r\n]*\]\s*)+/, '').match(/^\s*\{([^}]*)\}/)?.[1];
    if (opening) source.push(opening);
  } else {
    const root = record.match(/^\s*\(\s*;((?:[A-Z]+\s*(?:\[(?:\\[\s\S]|[^\]\\])*\]\s*)+)+)/)?.[1] ?? '';
    const comment = root.match(/\bGC\[((?:\\[\s\S]|[^\]\\])*)\]/)?.[1];
    if (comment) source.push(comment.replace(/\\([\]\\])/g, '$1').replace(/\\\r?\n/g, ''));
  }
  const pattern = new RegExp(`^EngineOptions v1 ${key}:\\s*(.+)$`, 'i');
  return source.flatMap(value => value.split(/\r?\n/)).flatMap(line => {
    const match = pattern.exec(line.trim());
    return match ? match[1].split(';').map(value => value.trim()) : [];
  });
}

export function explicitOptions(record, game, side) {
  const options = new Map();
  for (const pair of noteLines(record, game, side)) {
    // Public research settings contain only named boolean/numeric options.
    // Do not emit paths, credentials or other arbitrary engine strings.
    const match = /^([A-Za-z][A-Za-z0-9_-]{0,63})\s*=\s*(true|false|on|off|-?\d{1,8}(?:\.\d{1,6})?)$/i.exec(pair);
    if (!match) continue;
    const value = normalizedSwitch(match[2]) ?? match[2];
    options.set(match[1], value);
  }
  return options;
}

export async function availableTactics(docs, game) {
  const dirs = await readdir(path.join(docs, game, 'tactics'), { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return new Set(dirs.filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name)).map(entry => Number(entry.name)));
}

export function playerTacticSettings({ record, game, side, evidence, available }) {
  const tactics = new Map();
  const options = explicitOptions(record, game, side);
  const recordedOptions = new Set(options.keys());
  const renjuNames = { 即勝ち: 'ImmediateWin', 即負け防御: 'ImmediateDefense', 即防御: 'ImmediateDefense', 受け: 'ImmediateDefense', 即受け: 'ImmediateDefense', 両狙い: 'DoubleThreat', 先回り防御: 'PreemptiveDefense', 先回りの受け: 'PreemptiveDefense', 先回り: 'PreemptiveDefense', 先受け: 'PreemptiveDefense', 連四: 'ContinuousFour' };
  const renjuName = Object.keys(renjuNames).sort((a,b) => b.length-a.length).join('|');
  const renjuGroup = new RegExp(String.raw`((?:${renjuName})(?:[・と+]+(?:${renjuName}))*)\s*(?:を|は)?\s*(オン|オフ|有効|無効)`, 'g');
  const inferredOptions = new Map();
  for (const text of evidence) {
    const source = text.normalize('NFKC');
    for (const match of source.matchAll(tacticReferencePattern)) {
      const enabled = normalizedSwitch(match[2]);
      for (const number of match[1].match(/\d+/g).map(Number)) if (available.has(number)) tactics.set(number, enabled);
    }
    if (game === 'renju') {
      for (const match of source.matchAll(renjuGroup)) {
        for (const label of match[1].split(/[・と+]+/)) {
          const option = renjuNames[label];
          if (recordedOptions.has(option) || !optionTactics.renju[option]) continue;
          const observed = inferredOptions.get(option) ?? new Set();
          observed.add(normalizedSwitch(match[2]));
          inferredOptions.set(option, observed);
        }
      }
    }
  }
  for (const [name, observed] of inferredOptions) if (observed.size === 1) options.set(name, [...observed][0]);
  const settings = [];
  for (const [name, value] of options) {
    const number = optionTactics[game]?.[name];
    if (game === 'shogi' && name === 'PreferCaptures' && ['0', '1', '2'].includes(value)) {
      if (available.has(number)) tactics.set(number, value !== '0');
      settings.push(`駒取り方式=${['オフ', '取れる駒を取る', '駒損になる交換を避ける'][Number(value)]}`);
    } else if (typeof value === 'boolean' && number && available.has(number)) tactics.set(number, value);
    else {
      settings.push(`${name}=${typeof value === 'boolean' ? value ? 'オン' : 'オフ' : value}`);
    }
  }
  return { tactics: [...tactics].sort(([a],[b]) => a-b).map(([number, enabled]) => ({ number, enabled })), settings };
}
