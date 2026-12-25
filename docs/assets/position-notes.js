const activeSources = new WeakMap();
const noteAttribute = 'data-replay-at';
const olderAttributes = ['data-go-at', 'data-shogi-at'];

export function readMoveReferences(value, key) {
  return [...new Set(value.trim().split(/\s+/).flatMap(point => {
    const match = /^([^:\s]+):(\d+)$/.exec(point);
    if (match?.[1] !== key) return [];
    const step = Number(match[2]);
    return Number.isSafeInteger(step) ? [step] : [];
  }))];
}

export function linkedPositionNotes(root, key) {
  const attributes = [noteAttribute, ...olderAttributes];
  const selector = attributes.map(attribute => `[${attribute}]`).join(',');
  return [...(root?.querySelectorAll(selector) ?? [])].flatMap(node => {
    const attribute = attributes.find(name => node.hasAttribute(name));
    const steps = readMoveReferences(node.getAttribute(attribute), key);
    if (!steps.length) return [];
    const heading = Boolean(node.closest('h1,h2,h3,h4,h5,h6'));
    // Older articles contributed marks from the prose itself.
    const mark = heading || node.hasAttribute('data-replay-mark')
      || (attribute !== noteAttribute && !node.hasAttribute('data-replay-detail'));
    return [{ node, steps, heading, mark }];
  });
}

export function commentaryKeyframes(figure, notes, inherited) {
  if (figure?.dataset.replayFormat !== '1') return inherited;
  return notes.filter(note => note.heading).flatMap(note => note.steps);
}

export function commentaryRanges(figure, notes, keyframes, input, labelFor) {
  const headings = [...(figure.closest('main') ?? document).querySelectorAll('h2,h3,h4,h5,h6')];
  const groups = new Map();
  for (const {node, steps} of notes) {
    const heading = headings.findLast(candidate => candidate.contains(node) || candidate.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
    const key = heading ?? node;
    const group = groups.get(key) ?? { label: heading?.textContent.trim() ?? '', steps: [] };
    group.steps.push(...steps.filter(step => step >= Number(input.min) && step <= Number(input.max)));
    groups.set(key, group);
  }
  const ranges = [...groups.values()].filter(group => group.steps.length).map(group => {
    const start = Math.min(...group.steps);
    const label = group.label && group.label.toUpperCase() !== 'DATA' ? group.label : labelFor?.(start) ?? '';
    return { start, end: Math.max(...group.steps), label };
  });
  for (const step of keyframes) {
    if (!ranges.some(range => range.start <= step && step <= range.end)) ranges.push({start: step, end: step, label: labelFor?.(step) ?? ''});
  }
  return ranges.sort((a,b) => a.start - b.start || a.end - b.end);
}

export function positionNotes(notes) {
  const source = Symbol();
  return step => {
    let matched = false;
    for (const {node, steps} of notes) {
      const active = activeSources.get(node) ?? new Set();
      activeSources.set(node, active);
      if (steps.includes(step)) {
        matched = true;
        active.add(source);
      } else {
        active.delete(source);
      }
      node.classList.toggle("position-focus", active.size > 0);
    }
    return matched;
  };
}
