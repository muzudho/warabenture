import { openingRules, patterns, patternOptions } from './renju-openings.js?v=20261220-chess960';

export const games = {
  go: { name: '囲碁', first: '黒', second: '白', engine: 'きふわらべポリプロピレン' },
  shogi: { name: '将棋', first: '先手', second: '後手', engine: 'きふわらべメープル' },
  renju: { name: '連珠', first: '黒', second: '白', engine: 'きふわらべシリコン' },
  chess: { name: 'チェス', first: '白', second: '黒', engine: 'きふわらべブリキ' },
  reversi: { name: 'リバーシ', first: '青', second: '琥珀', engine: 'きふわらべエボナイト' },
  'dobutsu-shogi': { name: 'どうぶつしょうぎ', first: '先手', second: '後手', engine: 'きふわらべブナ', icon: new URL('../dobutsu-shogi/img/L.png', import.meta.url).href },
  backgammon: { name: 'バックギャモン', first: '青', second: '琥珀', engine: 'きふわらべフェルト', icon: new URL('../backgammon/icon.png', import.meta.url).href },
};

// URL query format version, independent of the engine and site versions.
export const PRACTICE_QUERY_VERSION = '1';

export const characters = {
  randamushi: { id: 1, name: 'らんだむし', image: 'randamushi-portrait-v1.png', description: '合法手からランダムに選ぶ' },
  tsumerandamushi: { id: 2, name: 'つめらんだむし', image: 'tsumerandamushi-portrait-v1.png', description: '合法手からランダムに選び、１手詰めを見逃さない' },
  warabemochi: { id: 3, name: 'わらべもち', image: 'warabemochi-portrait-v1.png', description: '隅の香車を守る、歩を突く、タダ捨てを避ける、駒損になる交換を避けながら駒を取る、強くなる駒は成る' },
  sukonbushi: { id: 4, name: '酢紺ぶし', image: 'sukonbushi-portrait-v6.png', description: 'わらべもちの５作戦に加え、１手詰めを見逃さない' },
  kifuwarabe: { id: 5, name: 'きふわらべ', image: 'kifuwarabe-portrait-v1.png', description: '１手詰めを狙い、味方の利きがある歩の交換を好む' },
};

export function availableOpponent(game, opponent) {
  return Object.hasOwn(characters, opponent);
}

export function resolveOpponent(game, opponent) {
  if (availableOpponent(game, opponent)) return opponent;
  const entry = Object.entries(characters).find(([, character]) => String(character.id) === opponent);
  return entry?.[0] ?? 'randamushi';
}

export function opponentDescription(game, opponent) {
  if (game === 'backgammon') return {
    randamushi: '合法な手順からランダムに選ぶ',
    tsumerandamushi: 'この出目で15枚を上げ切れる手順を優先する',
    warabemochi: '１枚だけになる場所をなるべく減らす',
    sukonbushi: '上がり切る手を優先し、１枚だけの場所を減らす',
    kifuwarabe: 'フェルト標準。残りの距離、上がり枚数、壁、単独の駒の危険を比べる',
  }[opponent];
  if (game === 'dobutsu-shogi') return {
    randamushi: '合法手からランダムに選ぶ',
    tsumerandamushi: 'キャッチやトライで勝てる手を優先する',
    warabemochi: '次にライオンを取られる手をなるべく避ける',
    sukonbushi: 'キャッチやトライを狙い、ライオンを守る',
    kifuwarabe: '３手先まで読んで、キャッチやトライを狙う',
  }[opponent];
  if (opponent === 'kifuwarabe') {
    return {
      go: '自分の眼を守り、アタリの１子を安全に逃がす手や相手の石を取る手を狙う',
      shogi: characters.kifuwarabe.description,
      renju: '１手で勝てるときは勝ち、相手の四や三を止める',
      chess: '１手詰めを狙い、新たに狙われた駒を取り返せないときは逃がす',
      reversi: '１手で勝てる手と角を優先し、相手に角を渡す手を避ける',
    }[game];
  }
  if (game === 'shogi') return characters[opponent].description;
  if (game === 'reversi') return ({randamushi:'合法手からランダムに選ぶ', tsumerandamushi:'合法手からランダムに選び、１手で勝てる場合は優先する', warabemochi:'合法な角のマスを優先する', sukonbushi:'１手で勝てる場合を優先し、合法な角のマスを選ぶ'})[opponent];
  if (opponent === 'warabemochi') {
    if (game === 'go') return '狙いのない外周への着手を避ける、目潰しをしない';
    if (game === 'renju') return '相手の四を止める、三の先端をふさいで両端の伸びを防ぐ';
    return '相手が新しく狙った駒を、取り返せないときは逃がす';
  }
  if (opponent === 'tsumerandamushi' || opponent === 'sukonbushi') {
    const prefix = opponent === 'sukonbushi' ? '現在は' : '';
    if (game === 'go') return opponent === 'sukonbushi' ? '狙いのない外周への着手を避ける、目潰しをしない、１手で取れる石を優先する' : '合法手からランダムに選び、１手で取れる石を優先する';
    if (game === 'renju') return opponent === 'sukonbushi' ? '相手の四と三を止め、１手で勝てるときは勝つ' : '合法手からランダムに選び、１手で勝てるときは勝つ';
    if (game === 'chess' && opponent === 'sukonbushi') return '相手が新しく狙った駒を、取り返せないときは逃がす。１手詰めを見逃さない';
    return `${prefix}合法手からランダムに選び、１手詰めを見逃さない`;
  }
  return characters[opponent].description;
}

export function randomReversiSettings(random = Math.random) {
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const width = integer(1, 19), height = integer(1, 19);
  const area = width * height;
  const mode = integer(area === 1 ? 1 : 0, 3);
  let blueStock = -1, amberStock = -1;
  if (mode === 0) {
    const total = integer(2, area);
    blueStock = integer(1, total - 1);
    amberStock = total - blueStock;
  } else if (mode === 1) blueStock = integer(1, area);
  else if (mode === 2) amberStock = integer(1, area);
  return { width, height, blueStock, amberStock };
}

export function readMatchOptions(url = new URL(location.href), defaultGame = 'go') {
  const version = url.searchParams.get('v');
  const versionSupported = version === null || version === PRACTICE_QUERY_VERSION;
  const query = versionSupported ? url.searchParams : new URLSearchParams();
  const game = query.get('game') ?? defaultGame;
  const selectedGame = Object.hasOwn(games, game) ? game : defaultGame;
  const size = Number(query.get('size'));
  const positionText = query.get('position');
  const position = positionText !== null && /^\d+$/.test(positionText) && Number(positionText) <= 959
    ? Number(positionText) : Math.floor(Math.random()*960);
  const dimension = (name, fallback) => {
    const n = Number(query.get(name));
    return Number.isInteger(n) && n >= 1 && n <= 19 ? n : fallback;
  };
  const width = dimension('width', 9), height = dimension('height', 7);
  const area = width * height;
  const defaultStock = Math.min(25, Math.floor(area / 2)) || -1;
  const stock = name => {
    if (!query.has(name)) return defaultStock;
    const n = Number(query.get(name));
    return Number.isInteger(n) && n >= 1 && n <= area ? n : -1;
  };
  let blueStock = stock('blueStock'), amberStock = stock('amberStock');
  if (blueStock > 0 && amberStock > 0 && blueStock + amberStock > area) {
    if (!query.has('blueStock')) blueStock = area - amberStock || -1;
    else if (!query.has('amberStock')) amberStock = area - blueStock || -1;
    else blueStock = amberStock = -1;
  }
  return {
    width, height, blueStock, amberStock,
    versionSupported,
    game: selectedGame,
    opponent: resolveOpponent(selectedGame, query.get('opponent')),
    humanFirst: query.get('side') !== 'second',
    size: [9, 13, 19].includes(size) ? size : 9,
    opening: Object.hasOwn(openingRules, query.get('opening')) ? query.get('opening') : 'free',
    pattern: Object.hasOwn(patterns, query.get('pattern')) ? query.get('pattern') : 'D1',
    variant: query.get('variant') === 'chess960' ? 'chess960' : 'standard',
    position,
  };
}

export function practiceUrl(url, options, { includeGame = true } = {}) {
  const result = new URL(url);
  const query = result.searchParams;
  for (const name of ['v', 'game', 'opponent', 'side', 'size', 'opening', 'pattern', 'variant', 'position', 'width', 'height', 'blueStock', 'amberStock']) query.delete(name);
  query.set('v', PRACTICE_QUERY_VERSION);
  if (includeGame) query.set('game', options.game);
  query.set('opponent', String(characters[options.opponent].id));
  query.set('side', options.humanFirst ? 'first' : 'second');
  if (options.game === 'go') query.set('size', String(options.size));
  if (options.game === 'reversi') for (const key of ['width', 'height', 'blueStock', 'amberStock']) query.set(key, String(options[key]));
  if (options.game === 'renju') {
    query.set('opening', options.opening ?? 'free');
    if (options.opening === 'preset') query.set('pattern', options.pattern ?? 'D1');
  }
  if (options.game === 'chess') {
    query.set('variant', options.variant ?? 'standard');
    if (options.variant === 'chess960') query.set('position', String(options.position));
  }
  return result;
}

export function replacePracticeUrl(options, urlOptions) {
  const url = practiceUrl(new URL(location.href), options, urlOptions);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  return url;
}

export function mountLobby(root, { iconBase, portraitBase, matchPath, chess960BackRank, gameIcon = key => new URL(`${key}-research-icon.png`, iconBase).href }) {
  const state = readMatchOptions();
  root.innerHTML = `${state.versionSupported ? '' : '<p role="status" class="practice-status">このURLの設定形式は未対応なので、初期設定を表示しています。</p>'}<form class="practice-lobby-form">
    <fieldset><legend>ゲームを選ぶ</legend><div class="practice-game-grid"></div></fieldset>
    <fieldset><legend>対局相手を選ぶ</legend><div class="practice-character-grid"></div></fieldset>
    <fieldset class="practice-settings"><legend>対局条件</legend>
    <label class="practice-board-size" data-opening-settings>開局規定 <select name="opening">${Object.entries(openingRules).map(([id,label]) => `<option value="${id}">${label}</option>`).join('')}</select></label>
    <div data-pattern-settings hidden>${patternOptions()}</div>
    <label class="practice-board-size" data-variant-settings hidden>対局ルール <select name="variant"><option value="standard">通常のチェス</option><option value="chess960">チェス960（フィッシャーランダム）</option></select></label>
    <div class="practice-chess960-settings" data-position-settings hidden>
      <div><label>初期配置番号 <input name="position" type="number" min="0" max="959" step="1" required></label>
        <button type="button" data-shuffle-position>シャッフル</button></div>
      <div class="practice-chess960-preview" data-chess960-preview aria-label="初期配置"></div>
    </div>
    <div data-reversi-settings hidden>
      <label class="practice-board-size">横幅 <input name="width" type="number" min="1" max="19" required></label>
      <label class="practice-board-size">縦幅 <input name="height" type="number" min="1" max="19" required></label>
      <label class="practice-board-size">青の持ち石 <input name="blueStock" type="number" min="-1" required></label>
      <label class="practice-board-size">琥珀の持ち石 <input name="amberStock" type="number" min="-1" required></label>
      <p>持ち石は -1 が無制限。両方有限の場合は合計が盤の面積以下です。</p>
      <button type="button" data-random-reversi>ランダム設定</button>
    </div>
    <p data-dice-rule hidden>色を選んでください。最初は１個ずつ振り、出目の大きい方が先に動きます。</p>
    <div class="practice-side-grid">
      <label><input type="radio" name="side" value="first"><span data-first></span></label>
      <label><input type="radio" name="side" value="second"><span data-second></span></label>
    </div><label class="practice-board-size">盤の大きさ <select name="size"><option value="9">9路</option><option value="13">13路</option><option value="19">19路</option></select></label></fieldset>
    <button class="practice-primary" type="submit">対局をはじめる</button>
  </form>`;
  const form = root.querySelector('form');
  const gameGrid = form.querySelector('.practice-game-grid');
  const characterGrid = form.querySelector('.practice-character-grid');
  for (const [key, game] of Object.entries(games)) {
    const label = document.createElement('label');
    label.className = 'practice-game-card';
    const radio = Object.assign(document.createElement('input'), {type:'radio', name:'game', value:key, checked:key === state.game});
    const icon = Object.assign(document.createElement('img'), {src:game.icon ?? gameIcon(key), alt:'', width:54, height:54});
    const name = Object.assign(document.createElement('span'), {textContent:game.name});
    label.append(radio, icon, name);
    gameGrid.append(label);
  }
  for (const [key, character] of Object.entries(characters)) {
    const label = document.createElement('label');
    label.className = 'practice-character-card';
    label.dataset.opponentCard = key;
    const radio = Object.assign(document.createElement('input'), {type:'radio', name:'opponent', value:key, checked:key === state.opponent});
    const image = Object.assign(document.createElement('img'), {src:new URL(character.image, portraitBase).href, alt:'', width:120, height:168});
    const text = document.createElement('div');
    const name = Object.assign(document.createElement('strong'), {textContent:character.name});
    const description = Object.assign(document.createElement('span'), {className:'practice-opponent-description'});
    description.dataset.character = key;
    text.append(name, description);
    label.append(radio, image, text);
    characterGrid.append(label);
  }
  form.elements.side.value = state.humanFirst ? 'first' : 'second';
  form.elements.size.value = String(state.size);
  form.elements.opening.value = state.opening;
  form.elements.pattern.value = state.pattern;
  form.elements.variant.value = state.variant;
  form.elements.position.value = String(state.position);
  for (const key of ['width', 'height', 'blueStock', 'amberStock']) form.elements[key].value = String(state[key]);
  const positionInput = form.elements.position;
  const readPosition = () => {
    const number = positionInput.valueAsNumber;
    if (Number.isInteger(number) && number >= 0 && number <= 959) state.position = number;
    return state.position;
  };
  function selectedOptions() {
    return {
      game: form.elements.game.value,
      opponent: form.elements.opponent.value,
      humanFirst: form.elements.side.value === 'first',
      size: Number(form.elements.size.value),
      opening: form.elements.opening.value,
      pattern: form.elements.pattern.value,
      variant: form.elements.variant.value,
      position: readPosition(),
      ...Object.fromEntries(['width', 'height', 'blueStock', 'amberStock'].map(key => [key, form.elements[key].valueAsNumber])),
    };
  }
  function refresh() {
    const game = form.elements.game.value;
    for (const card of form.querySelectorAll('[data-opponent-card]')) {
      const available = availableOpponent(game, card.dataset.opponentCard);
      card.hidden = !available;
      card.querySelector('input').disabled = !available;
    }
    if (!availableOpponent(game, form.elements.opponent.value)) form.elements.opponent.value = resolveOpponent(game, form.elements.opponent.value);
    const renju = game === 'renju';
    const chess = game === 'chess';
    const reversi = game === 'reversi';
    const stockFields = ['blueStock', 'amberStock'];
    const area = form.elements.width.valueAsNumber * form.elements.height.valueAsNumber;
    form.querySelector('[data-reversi-settings]').hidden = !reversi;
    for (const key of ['width', 'height', ...stockFields]) form.elements[key].disabled = !reversi;
    for (const key of stockFields) {
      const input = form.elements[key];
      const n = input.valueAsNumber;
      input.max = Number.isInteger(area) && area > 0 ? area : 361;
      input.setCustomValidity(n === 0 ? '持ち石は1以上または-1です。' : '');
    }
    const blue = form.elements.blueStock.valueAsNumber, amber = form.elements.amberStock.valueAsNumber;
    if (blue > 0 && amber > 0 && blue + amber > area) form.elements.amberStock.setCustomValidity('持ち石の合計は盤の面積以下にしてください。');
    const chess960 = chess && form.elements.variant.value === 'chess960';
    form.querySelector('[data-variant-settings]').hidden = !chess;
    form.querySelector('[data-position-settings]').hidden = !chess960;
    positionInput.disabled = !chess960;
    if (chess960) {
      const rank = chess960BackRank(readPosition());
      const pieces = {K:'♚',Q:'♛',R:'♜',B:'♝',N:'♞',P:'♟'};
      const preview = form.querySelector('[data-chess960-preview]');
      const layout = rank.toLowerCase() + 'pppppppp' + '.'.repeat(32) + 'PPPPPPPP' + rank;
      preview.replaceChildren(...[...layout].map((piece,index) => {
        const cell = document.createElement('span');
        cell.className = `practice-chess960-square ${(Math.floor(index/8)+index%8)%2?'dark':'light'}`;
        cell.setAttribute('aria-hidden','true');
        if (piece !== '.') {
          cell.textContent = pieces[piece.toUpperCase()];
          if (piece === piece.toUpperCase()) cell.classList.add('white');
        }
        return cell;
      }));
      preview.setAttribute('aria-label',`配置番号 ${state.position}、白の第1段 ${rank}`);
    }
    const taraguchi = renju && form.elements.opening.value === 'taraguchi10';
    form.querySelector('[data-opening-settings]').hidden = !renju;
    form.querySelector('[data-pattern-settings]').hidden = !renju || form.elements.opening.value !== 'preset';
    form.querySelector('[data-dice-rule]').hidden = game !== 'backgammon';
    form.querySelector('[data-first]').textContent = taraguchi ? '自分が仮先（最初は黒）' : `自分が${games[game].first}`;
    form.querySelector('[data-second]').textContent = taraguchi ? '自分が仮後（最初は白）' : `自分が${games[game].second}`;
    form.elements.size.closest('label').hidden = game !== 'go';
    for (const description of form.querySelectorAll('[data-character]')) description.textContent = opponentDescription(game, description.dataset.character);
    if (reversi && !['width', 'height', ...stockFields].every(key => form.elements[key].validity.valid)) return;
    const url = replacePracticeUrl(selectedOptions());
    for (const link of document.querySelectorAll('[data-site-navigation] a[aria-label="対局ロビー"]')) link.href = url.href;
  }
  form.querySelector('[data-random-reversi]').addEventListener('click', () => {
    for (const [key, value] of Object.entries(randomReversiSettings())) form.elements[key].value = String(value);
    refresh();
  });
  form.addEventListener('change', refresh);
  for (const key of ['width', 'height', 'blueStock', 'amberStock']) form.elements[key].addEventListener('input', refresh);
  positionInput.addEventListener('input', () => { if (positionInput.validity.valid) refresh(); });
  form.querySelector('[data-shuffle-position]').addEventListener('click', () => {
    positionInput.value = String((readPosition()+1+Math.floor(Math.random()*959))%960);
    refresh();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const options = selectedOptions();
    const target = practiceUrl(new URL(matchPath(options.game), location.href), options, { includeGame: false });
    location.assign(target.href);
  });
  refresh();
}
