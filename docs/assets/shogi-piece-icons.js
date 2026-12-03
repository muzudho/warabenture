// Directions are relative to the piece, so rotating the whole piece also rotates its guide.
const gold = ['NW','N','NE','E','S','W'];
export const moves = {
  '歩':{dots:['N']},'香':{bars:['N']},'桂':{jumps:['NW','NE']},
  '銀':{dots:['NW','N','NE','SE','SW']},'金':{dots:gold},
  'と':{dots:gold},'杏':{dots:gold},'圭':{dots:gold},'全':{dots:gold},
  '玉':{dots:['N','NE','E','SE','S','SW','W','NW']},
  '飛':{bars:['N','E','S','W']},'角':{bars:['NW','NE','SE','SW']},
  '竜':{bars:['N','E','S','W'],dots:['NW','NE','SE','SW']},
  '馬':{bars:['NW','NE','SE','SW'],dots:['N','E','S','W']}
};
const positions = {N:[30,7],NE:[47,16],E:[53,36],SE:[49,57],S:[30,64],SW:[11,57],W:[7,36],NW:[13,16]};
export function pieceIcon(label, shapes) {
  const origin = {'と':'歩','杏':'香','圭':'桂','全':'銀'};
  label = label === '王' ? '玉' : label;
  if (!moves[label]) return null;
  const guide = moves[label];
  const marks = [];
  for (const dir of guide.dots || []) {
    const [x,y] = positions[dir]; marks.push(`<circle class="move-dot" cx="${x}" cy="${y}" r="2.6"/>`);
  }
  for (const dir of [...(guide.bars || []),...(guide.jumps || [])]) {
    const [x,y] = positions[dir];
    // Knight jumps: two ranks forward, one file sideways (26.6 degrees from vertical).
    const horizontal = guide.jumps ? 2 : 3;
    const dx = dir.includes('E') ? horizontal : dir.includes('W') ? -horizontal : 0;
    const dy = dir.includes('N') ? -4 : dir.includes('S') ? 4 : 0;
    marks.push(`<path class="${guide.jumps ? 'move-jump' : 'move-bar'}" d="M${x-dx} ${y-dy}L${x+dx} ${y+dy}"/>`);
  }
  const base = label === '馬' ? '角' : label === '竜' ? '飛' : label;
  const main = origin[label] ? '金' : base;
  const color = /^[と杏圭全馬竜]$/.test(label) ? '#b93622' : '#172c39';
  const badge = origin[label] ? `<g class="origin-icon" fill="#172c39" transform="translate(39 46) scale(.34)">${shapes[origin[label]]}</g>` : '';
  const transform = origin[label] ? 'translate(11 19) scale(.88)'
    : /^[歩香桂]$/.test(label) ? 'translate(8.4 14) scale(1.08)'
    : /^[角馬]$/.test(label) ? 'translate(7.6 12) scale(1.12)'
    : label === '金' ? 'translate(10 19)'
    : /^[玉銀]$/.test(label) ? 'translate(9.2 12) scale(1.04)'
    : 'translate(12 14) scale(.9)';
  return `<svg viewBox="0 0 60 72" aria-hidden="true" focusable="false"><g class="movement-guide" fill="#087768" stroke="#087768">${marks.join('')}</g><g class="main-icon" fill="${color}" transform="${transform}">${shapes[main]}</g>${badge}</svg>`;
}
