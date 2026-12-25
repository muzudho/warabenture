const modelNames = {
  polypropylene: 'ポリプロピレン',
  'ポリプロピレン': 'ポリプロピレン',
  maple: 'メープル',
  'メープル': 'メープル',
  silicone: 'シリコン',
  'シリコン': 'シリコン',
  blik: 'ブリキ',
  'ブリキ': 'ブリキ',
};

const model = /^(?:(?:きふわらべ(?:囲碁|将棋|連珠|チェス)?|Kifuwarabe\s*(?:Go|Shogi|Renju|Chess)?)\s*)?(Polypropylene|ポリプロピレン|Maple|メープル|Silicone|シリコン|Blik|ブリキ)(.*)$/i;

function formatDetails(suffix, alias) {
  return suffix.replace(/^[\s・／/]+/, '').replace(/[（(]/g, '／').replace(/[）)]/g, '')
    .split(/[／/]/).map(value => value.trim()).filter(Boolean).flatMap((value, index) => {
      if (index === 0 && /^\d+$/.test(value)) return [`登録名 ${alias} ${value}`];
      const trial = /^(?:試験|trial)\s*(\d+)(?:\s+(.+))?$/i.exec(value);
      if (trial) return [`試験 ${trial[1]}`, ...(trial[2] ? [trial[2]] : [])];
      if (/^(?:Polypropylene|Maple|Silicone|Blik)\s+\d+$/i.test(value)) return [`登録名 ${value}`];
      return [value];
    });
}

// Only the four known Kifuwarabe models are canonicalized. Recorded aliases
// and engine settings remain available as additional display information.
export function formatPlayerIdentity(recordedName) {
  const source = String(recordedName).trim();
  if (/^(?:ランダムムーブ|即勝ちのみオン)$/.test(source)) {
    return { name: '対局者名の記録なし', additionalInfo: [source] };
  }
  const unwrapped = source.replace(/^きふわらべ[（(]([^）)]+)[）)]$/, 'きふわらべ$1');
  const match = model.exec(unwrapped);
  if (!match) return { name: source, additionalInfo: [] };
  const [, alias, remainder] = match;
  if (/^[a-z]/i.test(remainder) && /^[a-z]/i.test(alias)) return { name: source, additionalInfo: [] };
  let name = 'きふわらべ' + modelNames[alias.toLowerCase()];
  let suffix = remainder.trim();
  const serial = /^[#＃]\s*([0-9０-９]+)/.exec(suffix);
  if (serial) {
    const digits = serial[1].normalize('NFKC').replace(/[0-9]/g, digit => String.fromCharCode(digit.charCodeAt(0) + 0xfee0));
    name += '＃' + digits;
    suffix = suffix.slice(serial[0].length).trim();
  }
  const version = /^v?(\d+\.\d+(?:\.\d+)*(?:-[\w.-]+)?)(?=$|\s|[（(/／・])/i.exec(suffix);
  if (version) {
    name += ' v' + version[1];
    suffix = suffix.slice(version[0].length).trim();
  }
  return { name, additionalInfo: formatDetails(suffix, alias) };
}
