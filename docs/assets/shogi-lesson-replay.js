import {commentaryKeyframes, commentaryRanges, linkedPositionNotes, positionNotes} from "./position-notes.js";
import {addReplayNavigation, articleReplayStart, referencedReplayKeyframes, replayKeyframes, replayRecord} from "./replay-navigation.js";
import {connectReplayReader} from "./replay-reader.js?v=20261219-toolbar";
import {replayBoardCopy, replayBoardHelp, shogiBoardDiagram} from "./replay-board-tools.js";
import {createShogiReplayGuide} from "./shogi-board-crop.js?v=20261205-notation";

const glyphs = {
  P: "歩", L: "香", N: "桂", S: "銀", G: "金", B: "角", R: "飛", K: "玉",
  "+P": "と", "+L": "杏", "+N": "圭", "+S": "全", "+B": "馬", "+R": "竜",
};
const files = [9, 8, 7, 6, 5, 4, 3, 2, 1];
const ranks = [..."一二三四五六七八九"];
const handText = hand => Object.entries(hand).filter(([, count]) => count)
  .map(([code, count]) => `${glyphs[code]}${count}`).join(" ");

export function setupLessonReplay(board, {updateHands, repaint, formatLabel}) {
  const figure = board.closest("figure");
  const sourceId = figure?.dataset.replaySource;
  const source = sourceId ? document.getElementById(sourceId) : figure?.querySelector(".shogi-lesson-frames");
  if (!source) return null;
  const {frames, initial: defaultPosition = 0} = replayRecord(source);
  const initial = Number(figure.dataset.origin ?? defaultPosition);
  const cells = [...board.querySelectorAll(":scope > span[role=cell]")];
  if (cells.length !== 81 || !frames[initial] || frames.length < 2 || frames.some(frame => frame.board.length !== 81)) return null;

  const id = figure.dataset.replayKey || figure.dataset.replay || source.dataset.replay;
  const article = figure.closest('main');
  const notes = linkedPositionNotes(article, id).filter(note => note.steps.some(step => step < frames.length));
  const focusNotes = positionNotes(notes);
  const followReader = connectReplayReader(figure, notes);
  const guideMove = createShogiReplayGuide(board, cells, frames);
  const bar = document.createElement("div");
  bar.className = "shogi-lesson-seek replay-board-toolbar";
  const previous = document.createElement("button");
  previous.type = "button";
  previous.textContent = "◀";
  previous.setAttribute("aria-label", "前の局面へ");
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = "▶";
  next.setAttribute("aria-label", "次の局面へ");
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = String(frames.length - 1);
  slider.step = "1";
  slider.setAttribute("aria-label", "将棋盤の局面");
  const status = document.createElement("output");
  status.setAttribute("aria-live", "polite");
  const copy = replayBoardCopy(() => {
    const {board, hands} = frames[selected];
    return shogiBoardDiagram({ board, files, ranks, hands: hands.map(handText), label: code => {
      const glyph = glyphs[code.toUpperCase()];
      return glyph ? `${code === code.toLowerCase() ? "△" : "▲"}${glyph}` : "";
    }});
  });
  const help = replayBoardHelp({ note: "コピーした盤図では▲が先手、△が後手です。" });
  bar.append(previous, next, slider, copy.button, status, copy.status);
  board.parentElement.after(bar, help);
  const views = sourceId ? [...article.querySelectorAll('figure[data-replay-source]')].filter(view => view.dataset.replaySource === sourceId) : [figure];
  const marks = views.flatMap(view => [Number(view.dataset.origin ?? initial),
    ...referencedReplayKeyframes(view),
    ...linkedPositionNotes(article, view.dataset.replayKey || view.dataset.replay || id).flatMap(note => note.mark ? note.steps : [])]);
  const keyframes = replayKeyframes(commentaryKeyframes(figure, notes, marks), slider);
  const segments = commentaryRanges(figure, notes, keyframes, slider, step => frames[step].label);
  const syncNav = addReplayNavigation(slider, previous, next, keyframes, {
    segments, labelFor: step => frames[step].label,
  });
  let selected = initial;

  function updateLabel() {
    const label = formatLabel(frames[selected].label);
    slider.setAttribute("aria-valuetext", label);
    status.textContent = label;
  }

  function show(index, draw = true) {
    copy.status.textContent = "";
    selected = Math.max(0, Math.min(frames.length - 1, index));
    const frame = frames[selected];
    if (draw) {
      cells.forEach((cell, i) => {
        const code = frame.board[i];
        const label = glyphs[code.toUpperCase()];
        cell.setAttribute("aria-label", `${9 - i % 9}筋${Math.floor(i / 9) + 1}段 ${label || "空"}`);
        cell.replaceChildren();
        if (!label) return;
        const piece = document.createElement("i");
        piece.textContent = label;
        if (code === code.toLowerCase()) piece.className = "white";
        cell.append(piece);
      });
      updateHands(frame.hands.map(handText));
      repaint();
    }
    guideMove(selected);
    focusNotes(selected);
    slider.value = String(selected);
    previous.disabled = selected === 0;
    next.disabled = selected === frames.length - 1;
    syncNav();
    updateLabel();
    followReader(selected);
  }

  previous.addEventListener("click", () => show(selected - 1));
  next.addEventListener("click", () => show(selected + 1));
  slider.addEventListener("input", () => show(Number(slider.value)));
  const first = articleReplayStart(slider, segments[0]?.start ?? (figure.dataset.replayFormat === '1' ? 0 : initial));
  show(first, Boolean(sourceId) || first !== initial);
  return updateLabel;
}

