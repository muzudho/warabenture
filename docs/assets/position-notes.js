const activeSources = new WeakMap();

export function linkedPositionNotes(root, attribute, key) {
  const prefix = `${key}:`;
  return [...root.querySelectorAll(`[${attribute}]`)].flatMap(node => {
    const steps = node.getAttribute(attribute).split(/\s+/)
      .filter(point => point.startsWith(prefix))
      .map(point => Number(point.slice(prefix.length)));
    return steps.length ? [{node, steps, detail: node.hasAttribute('data-replay-detail')}] : [];
  });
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
