const color = blue => blue ? '青' : '琥珀';
const pointName = point => point === 25 ? 'バー' : point === 0 ? '上がり' : String(point);
const diceMarks = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const stepsText = steps => steps.map(s => pointName(s.from) + '→' + pointName(s.to)).join('、');

function mountPracticeBoard(root, record, { humanFirst, onAction }) {
  const frame = document.createElement('div');
  frame.className = 'felt';
  frame.innerHTML = `
    <div class="felt-score"><span data-away></span><span data-home></span></div>
    <div class="felt-table">
      <div class="felt-row felt-north"></div>
      <div class="felt-row felt-south"></div>
      <button type="button" class="felt-bar" data-point="25" aria-label="バー"></button>
      <button type="button" class="felt-off" data-point="0">上がり</button>
      <div class="felt-banner" hidden></div>
    </div>
    <div class="felt-turn"><strong data-turn></strong><div class="felt-dice"></div><span data-steps></span></div>
    <div class="felt-actions">
      <button type="button" data-hint>動かし方の例</button>
      <button type="button" data-undo>１つ戻す</button>
      <button type="button" data-commit>手を確定</button>
    </div>
    <p class="felt-guide" role="status"></p>
    <small class="felt-previous"></small>
    <details><summary>初めての遊び方</summary>
      <p>上がりは盤の右側です。残りのピップは、全ての駒が上がるまでの距離の合計です。小さいほどゴールに近づいています。</p>
      <p>使える目を残してしまう手順には印が出ません。迷ったら「動かし方の例」で１手ずつ確かめられます。</p>
      <p>最初は青と琥珀が１個ずつ振り、大きい目の人が両方を使います。同じ目なら振り直します。次からは自動で２個振り、ゾロ目は４回動かせます。</p>
      <p>上段を左へ、下段を右へ進んで、右下の６マスに自分の駒を集めます。１枚を続けて動かしても、別々の駒を動かしても構いません。</p>
      <p>相手が２枚以上いる場所には止まれません。１枚ならバーへ送れます。自分の駒がバーにあれば、上段右端から出目を数えて盤に戻します。</p>
      <p>使える目はできるだけ多く使います。どちらか１個しか使えず両方を選べるときは、大きい目を使います。動けなければパスです。</p>
      <p>全部が右下に集まると上がれます。ちょうどの目ならその駒を、もっと大きい目なら一番遠い駒を上げられます。先に15枚を上げたら勝ちです。</p>
    </details>`;
  const get = selector => frame.querySelector(selector);
  const cells = [get('.felt-off')];
  // Mirror the numbers for amber. Both players finish at the bottom right.
  for (let relative = 1; relative <= 24; relative++) {
    const point = humanFirst ? relative : 25 - relative;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.point = point;
    button.innerHTML = '<span></span><b></b>';
    button.firstChild.textContent = point;
    cells[point] = button;
    const row = get(relative <= 12 ? '.felt-south' : '.felt-north');
    if (relative <= 12) row.prepend(button);
    else row.append(button);
  }
  cells[25] = get('.felt-bar');
  const banner = get('.felt-banner');
  const hint = get('[data-hint]'), undo = get('[data-undo]'), commit = get('[data-commit]');
  const guide = get('.felt-guide');
  let current, selected, options = [];
  function stack(blue, count) {
    const stack = document.createElement('span');
    stack.className = blue ? 'felt-blue' : 'felt-amber';
    for (let i = 0; i < Math.min(count,5); i++) {
      const disk = document.createElement('i');
      if (i === 4 && count > 5) disk.textContent = count;
      stack.append(disk);
    }
    return stack;
  }
  function show(index) {
    current = record.frames[index];
    selected = undefined;
    for (const [i,n] of current.points.entries()) {
      const cell = cells[i+1];
      cell.lastChild.replaceChildren();
      if (n) cell.lastChild.append(stack(n > 0, Math.abs(n)));
      cell.setAttribute('aria-label', (i+1) + '番 ' + (n ? color(n > 0) + Math.abs(n) + '枚' : '空き'));
    }
    const bar = cells[25];
    bar.replaceChildren();
    for (const blue of [!humanFirst,humanFirst]) {
      const i = blue ? 0 : 1;
      const score = get(blue === humanFirst ? '[data-home]' : '[data-away]');
      score.className = blue ? 'felt-blue' : 'felt-amber';
      score.textContent = (blue === humanFirst ? 'あなた' : '相手') + '　上がり ' + current.off[i] + ' / 15　残り ' + current.pips[i] + ' ピップ';
      const label = document.createElement('span');
      label.className = score.className;
      label.textContent = current.bar[i] || '';
      bar.append(label);
    }
    bar.setAttribute('aria-label', 'バー　青' + current.bar[0] + '枚、琥珀' + current.bar[1] + '枚');
    banner.hidden = !current.result;
    banner.textContent = current.result;
    const remaining = [...current.dice];
    for (const step of current.steps) remaining.splice(remaining.indexOf(step.die),1);
    const dice = get('.felt-dice');
    dice.replaceChildren(...current.dice.map((value,i) => {
      const face = document.createElement('span');
      const used = !remaining.includes(value);
      if (!used) remaining.splice(remaining.indexOf(value),1);
      face.className = (used ? 'spent ' : '') + (current.turn === 1 ? (i === 0 ? 'felt-blue' : 'felt-amber') : (current.turnName === '青' ? 'felt-blue' : 'felt-amber'));
      face.textContent = diceMarks[value];
      face.setAttribute('aria-label', value + (used ? ' 使用済み' : ' 未使用'));
      return face;
    }));
    get('[data-turn]').textContent = current.result ? '終局' : current.turn === 1 ? '初回の出目' : current.turnName + 'の出目';
    get('[data-steps]').textContent = stepsText(current.steps);
    const previous = get('.felt-previous');
    if (current.lastPlay) {
      const [side, roll, play] = current.lastPlay.split('　');
      const notation = play === 'pass' ? 'パス' : play.split(',').map(pair =>
        pair.split('/').map(n => pointName(Number(n))).join('→')
      ).join('、');
      previous.textContent = '直前の手　' + side + '　' + roll + '　' + notation;
    } else {
      previous.textContent = '初回は大きい目の人が、両方の目を使います。';
    }
  }
  function refreshActions(moves) {
    options = moves;
    const sources = new Set(moves.map(m => m.from));
    const targets = new Map(moves.filter(m => selected != null && m.from === selected).map(m => [m.to,m]));
    for (const [point,cell] of cells.entries()) {
      cell.disabled = !sources.has(point) && !targets.has(point);
      cell.classList.toggle('can-pick', sources.has(point));
      cell.classList.toggle('picked', selected === point);
      cell.classList.toggle('can-land', targets.has(point));
      cell.dataset.die = targets.get(point)?.die ?? '';
      cell.classList.toggle('moved', current.steps.at(-1)?.to === point);
    }
    hint.disabled = !moves.some(m => m.from != null);
    undo.disabled = !moves.some(m => m.id === 'undo');
    const pass = moves.some(m => m.id === 'pass');
    commit.disabled = !moves.some(m => m.id === 'confirm') && !pass;
    commit.textContent = pass ? 'パス' : '手を確定';
    guide.textContent = current.result ?? (!current.humanTurn ? '相手の手順を再生中…'
      : pass ? '動かせる駒がありません。パスを押してください。'
      : !commit.disabled ? 'この手順でよければ「手を確定」を押そう。'
      : selected != null ? pointName(selected) + ' から、黄色い行き先を選んでください。'
      : sources.has(25) ? 'まずバーの駒を盤に戻そう。中央のバーを押してください。'
      : '緑の枠の駒を選んで、黄色い行き先を押そう。');
  }
  for (const [point,cell] of cells.entries()) {
    cell.addEventListener('click', () => {
      const move = options.find(m => selected != null && m.from === selected && m.to === point);
      if (move) return onAction(move);
      selected = selected === point ? undefined : point;
      refreshActions(options);
    });
  }
  hint.onclick = () => {
    const example = options.find(move => move.from != null);
    if (!example) return;
    selected = example.from;
    refreshActions(options);
    guide.textContent = '例　' + pointName(selected) + ' → ' + pointName(example.to) + '（' + example.die + 'の目）';
  };
  undo.onclick = () => onAction(options.find(m => m.id === 'undo'));
  commit.onclick = () => onAction(options.find(m => m.id === 'confirm' || m.id === 'pass'));
  root.replaceChildren(frame);
  function turnMessage() {
    if (!current.humanTurn) return '相手の番です。駒の動きを見てみよう。';
    if (!commit.disabled) return '「' + commit.textContent + '」で次に進みます。';
    return 'あなたの番です。駒を選んで動かしてください。';
  }
  return { frame, show, refreshActions, turnMessage };
}

export const gameOptions = {
  workerUrl: new URL('../match/backgammon/worker.js', import.meta.url),
  practiceRecord: state => ({ frames: [state] }),
  mountPracticeBoard,
  fileSuffix: 'json',
  rules: '１局勝負。サイコロは自動です。手を確定するまでは何度でも戻せます。ダブルなし。1000ターンで引き分けです。',
};
