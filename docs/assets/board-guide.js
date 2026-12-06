export function createBoardGuide({ cells, columns, files, ranks }) {
  if (!document.getElementById('board-guide-style')) {
    const style = document.createElement('link');
    style.id = 'board-guide-style';
    style.rel = 'stylesheet';
    style.href = new URL('./board-guide.css', import.meta.url).href;
    document.head.append(style);
  }

  let previous;
  let active = [];
  return index => {
    if (index === previous) return;
    previous = index;
    for (const [element, name] of active) element.classList.remove(name);
    active = [];
    if (!cells[index] || cells[index].hidden) return;

    const file = index % columns;
    const rank = Math.floor(index / columns);
    function mark(element, name) {
      if (!element || element.hidden) return;
      element.classList.add(name);
      active.push([element, name]);
    }
    mark(cells[index], 'board-guide-destination');
    mark(files[file], 'board-guide-coordinate');
    mark(ranks[rank], 'board-guide-coordinate');
    for (let i = file; i < cells.length; i += columns) mark(cells[i], 'board-guide-file');
    for (let i = rank * columns; i < (rank + 1) * columns; i++) mark(cells[i], 'board-guide-rank');
  };
}
