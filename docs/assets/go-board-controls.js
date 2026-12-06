import {linkedPositionNotes, positionNotes} from "./position-notes.js";
import {addReplayNavigation, referencedReplayKeyframes, replayKeyframes, seekReplay} from "./replay-navigation.js";
import {connectReplayReader} from "./replay-reader.js";

(() => {
  const sharedLegend = document.querySelector(".go-legend");
  const direct = (container, selector) => container.querySelector(`:scope > ${selector}`);
  const replayId = controls => controls.dataset.replaySource || controls.dataset.replayId || 'go-replay-data';
  const article = document.querySelector('main') || document.body;
  const keyframesByRecord = new Map();
  const replays = [...document.querySelectorAll('.go-replay')];
  for (const [index, controls] of replays.entries()) {
    const id = replayId(controls);
    const marks = keyframesByRecord.get(id) || new Map();
    for (const marker of controls.querySelectorAll('.go-keyframe')) {
      marks.set(Number(marker.dataset.ply), marker.title);
    }
    const origin = Number(controls.dataset.origin);
    if (!marks.has(origin)) marks.set(origin, `${origin}手目：この図の局面`);
    const notes = linkedPositionNotes(article, 'data-go-at', controls.dataset.replayId || `go-${index + 1}`);
    for (const {steps} of notes.filter(note => !note.detail)) for (const step of steps) {
      if (!marks.has(step)) marks.set(step, `${step}手目：注目局面`);
    }
    for (const step of referencedReplayKeyframes(controls.closest('figure'))) {
      if (!marks.has(step)) marks.set(step, `${step}手目：参考棋譜の注目局面`);
    }
    keyframesByRecord.set(id, marks);
  }

  function addReplayJumps(controls) {
    const input = controls.querySelector('.go-seek-input');
    const previous = controls.querySelector('[data-step="-1"]');
    const next = controls.querySelector('[data-step="1"]');
    const marks = keyframesByRecord.get(replayId(controls));
    const track = controls.querySelector('.go-seek-marks');
    if (!input || !previous || !next || !marks) return;
    const steps = replayKeyframes(marks.keys(), input);
    const syncNav = addReplayNavigation(input, previous, next, steps, { track, labelFor: step => marks.get(step) });
    new MutationObserver(syncNav).observe(controls, {attributeFilter: ['data-ply']});
    if (steps.length && Number(input.value) !== steps[0]) seekReplay(input, steps[0]);
  }

  function captionNote(figure) {
    const caption = direct(figure, "figcaption");
    if (!caption) return null;
    const note = document.createElement("span");
    note.append(...caption.childNodes);
    caption.append(note);
    return note;
  }

  function followReplay(figure, controls, key) {
    const origin = Number(controls.dataset.origin);
    const notes = linkedPositionNotes(figure.closest("main") || document.body, "data-go-at", key);
    const followReader = connectReplayReader(figure, notes);
    if (!notes.some(note => note.steps.includes(origin))) {
      const caption = captionNote(figure);
      if (caption) notes.push({node: caption, steps: [origin]});
    }
    const focusNotes = positionNotes(notes);
    const fallback = document.createElement("p");
    fallback.className = "go-position-note";
    const current = document.createElement("span");
    current.className = "position-focus";
    current.setAttribute("role", "status");
    fallback.append(current);
    controls.after(fallback);
    function sync() {
      const step = Number(controls.dataset.ply);
      fallback.hidden = focusNotes(step);
      followReader(step);
      if (fallback.hidden) return;
      const keyframe = controls.querySelector('.replay-mark[aria-current="step"]');
      current.textContent = keyframe?.title || controls.querySelector(".go-seek-input")?.getAttribute("aria-valuetext") || "";
      fallback.hidden = !current.textContent;
    }
    new MutationObserver(sync).observe(controls, {attributeFilter: ["data-ply"]});
    sync();
    return fallback;
  }

  function boardHelp(container, replay = false) {
    let help = direct(container, ".go-usage");
    if (!help) {
      help = document.createElement("details");
      help.className = "go-usage";
      const summary = document.createElement("summary");
      summary.textContent = "盤図の使い方";
      const text = document.createElement("p");
      text.textContent = replay
        ? "［◀］［▶］とシークバーで手を進めたり戻したりできます。［◆←］［→◆］で前後の注目局面へ移動します。コピーボタンは表示中の盤図をMarkdown形式でコピーします。"
        : "コピーボタンは、この盤図をMarkdown形式でコピーします。";
      help.append(summary, text);
    }
    const legend = direct(container, ".go-legend") || sharedLegend?.cloneNode(true);
    if (legend) help.append(legend);
    return help;
  }

  let replayCount = 0;
  for (const figure of document.querySelectorAll("figure")) {
    if (figure.parentElement.matches(".go-comparison")) continue;
    const tools = direct(figure, ".go-tools");
    if (!tools) continue;
    const controls = direct(figure, ".go-replay");
    const help = boardHelp(figure, Boolean(controls));
    let helpAnchor = tools;
    if (controls) {
      controls.classList.add("go-board-toolbar");
      controls.append(tools);
      const skipNotice = controls.querySelector(".go-skip-notice");
      if (skipNotice) controls.append(skipNotice);
      addReplayJumps(controls);
      replayCount++;
      helpAnchor = followReplay(figure, controls, controls.dataset.replayId || `go-${replayCount}`);
    }
    helpAnchor.after(help);
  }

  for (const group of document.querySelectorAll(".go-comparison")) {
    const controls = direct(group, ".go-comparison-controls");
    if (!controls || controls.hidden) continue;
    controls.classList.add("go-board-toolbar");
    const help = boardHelp(group);
    const figures = [...group.querySelectorAll(":scope > figure")];
    const focusCaption = positionNotes(figures.flatMap((figure, index) => {
      const caption = captionNote(figure);
      return caption ? [{node: caption, steps: [index]}] : [];
    }));
    function placeControls() {
      const figure = direct(group, "figure:not([hidden])");
      focusCaption(figures.indexOf(figure));
      if (!figure || controls.parentElement === figure) return;
      const tools = direct(figure, ".go-tools");
      if (!tools) return;
      const focus = document.activeElement;
      const restoreFocus = controls.contains(focus);
      const previousTools = direct(controls, ".go-tools");
      if (previousTools) controls.before(previousTools);
      if (figure.moveBefore) figure.moveBefore(controls, tools);
      else tools.before(controls);
      controls.append(tools);
      controls.after(help);
      if (restoreFocus) (focus.disabled ? controls.querySelector("input") : focus).focus();
    }
    controls.addEventListener("input", placeControls);
    controls.addEventListener("click", event => {
      if (event.target.closest("[data-compare-step]")) placeControls();
    });
    placeControls();
  }
})();
