import {commentaryKeyframes, commentaryRanges, linkedPositionNotes, positionNotes} from "./position-notes.js";
import {addReplayNavigation, articleReplayStart, referencedReplayKeyframes, replayKeyframes, seekReplay} from "./replay-navigation.js";
import {connectReplayReader} from "./replay-reader.js?v=20261219-toolbar";
import {replayBoardHelp} from "./replay-board-tools.js";
import {useSharedGoBoards} from "./article-board-adapter.js";

(async () => {
  const shared = document.querySelector('[data-article-replay], figure[data-studio-kifu]') ? await import('./article-commentary.js?v=0.5.2') : null;
  if (document.querySelector('[data-article-replay]')) {
    await shared.mountArticleCommentaries(document);
  }
  const sharedLegend = document.querySelector(".go-legend");
  const direct = (container, selector) => container.querySelector(`:scope > ${selector}`);
  const replayId = controls => controls.dataset.replaySource || controls.dataset.replayId || 'go-replay-data';
  const article = document.querySelector('main') || document.body;
  const keyframesByRecord = new Map();
  const replays = [...document.querySelectorAll('.go-replay')];
  const commentaryKeys = new Map(replays.map((controls, index) => {
    const figure = controls.closest('figure');
    const fallback = controls.dataset.replayId || `go-${index + 1}`;
    const key = figure?.dataset.replayKey || [figure?.id, fallback, `go-${index + 1}`]
      .find(candidate => candidate && linkedPositionNotes(article, candidate).length) || fallback;
    return [controls, key];
  }));
  for (const controls of replays) {
    const id = replayId(controls);
    const marks = keyframesByRecord.get(id) || new Map();
    for (const marker of controls.querySelectorAll('.go-keyframe')) {
      marks.set(Number(marker.dataset.ply), marker.title);
    }
    const origin = Number(controls.dataset.origin);
    if (!marks.has(origin)) marks.set(origin, `${origin}手目：この図の局面`);
    const notes = linkedPositionNotes(article, commentaryKeys.get(controls));
    for (const {steps} of notes.filter(note => note.mark)) for (const step of steps) {
      if (!marks.has(step)) marks.set(step, `${step}手目：注目局面`);
    }
    for (const step of referencedReplayKeyframes(controls.closest('figure'))) {
      if (!marks.has(step)) marks.set(step, `${step}手目：参考棋譜の注目局面`);
    }
    keyframesByRecord.set(id, marks);
  }

  function addReplayJumps(figure, controls, key) {
    const input = controls.querySelector('.go-seek-input');
    const previous = controls.querySelector('[data-step="-1"]');
    const next = controls.querySelector('[data-step="1"]');
    const marks = keyframesByRecord.get(replayId(controls));
    const track = controls.querySelector('.go-seek-marks');
    if (!input || !previous || !next || !marks) return;
    const notes = linkedPositionNotes(article, key);
    const steps = replayKeyframes(commentaryKeyframes(figure, notes, marks.keys()), input);
    const segments = commentaryRanges(figure, notes, steps, input, step => marks.get(step));
    const syncNav = addReplayNavigation(input, previous, next, steps, { track, segments, labelFor: step => marks.get(step) });
    new MutationObserver(syncNav).observe(controls, {attributeFilter: ['data-ply']});
    const first = articleReplayStart(input, segments[0]?.start ?? (figure.dataset.replayFormat === '1' ? Number(input.min) : Number(input.value)));
    if (Number(input.value) !== first) seekReplay(input, first);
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
    const notes = linkedPositionNotes(figure.closest("main") || document.body, key);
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
      const keyframe = controls.querySelector('.replay-segment[aria-current="step"]');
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
      help = replayBoardHelp({ replay });
      help.className = "go-usage";
    }
    help.classList.add("replay-board-help");
    const legend = direct(container, ".go-legend") || sharedLegend?.cloneNode(true);
    if (legend) help.append(legend);
    return help;
  }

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
      const key = commentaryKeys.get(controls);
      addReplayJumps(figure, controls, key);
      helpAnchor = followReplay(figure, controls, key);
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
  useSharedGoBoards(article);
  for (const figure of article.querySelectorAll('figure[data-studio-kifu][data-studio-commentary]')) {
    const controls = direct(figure, '.go-replay');
    const url = shared.articleStudioUrl('go', new URL(location.href), figure.dataset.studioKifu, figure.dataset.studioCommentary);
    const edit = shared.articleEditorLink('go', url);
    function update() {
      url.searchParams.set('teme', controls?.dataset.ply ?? figure.dataset.studioStep ?? '0');
      edit.update();
    }
    figure.append(edit.element);
    if (controls) new MutationObserver(update).observe(controls, {attributeFilter:['data-ply']});
    update();
  }
})();
