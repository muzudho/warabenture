// Board diagrams belong to the article body; only supplementary text may collapse.
export function expandBoardDetails(html) {
  const stack = [], edits = [];
  for (const match of html.matchAll(/<\/?details\b[^>]*>/gi)) {
    if (!/^<\//.test(match[0])) { stack.push(match); continue; }
    const start = stack.pop();
    if (!start) throw new Error('Unbalanced details in Shogi article');
    const bodyStart = start.index + start[0].length;
    const body = html.slice(bodyStart, match.index);
    if (!/<figure\b|role=["'](?:table|grid)["']|id=["']board["']|class=["'][^"']*shogi-(?:static|board)/i.test(body)) continue;
    edits.push([start.index, bodyStart, '<section class="shogi-board-section">'], [match.index, match.index + match[0].length, '</section>']);
    const summary = body.match(/^\s*<summary\b[^>]*>([\s\S]*?)<\/summary>/i);
    if (summary) edits.push([bodyStart, bodyStart + summary[0].length, `<h3>${summary[1]}</h3>`]);
  }
  if (stack.length) throw new Error('Unbalanced details in Shogi article');
  for (const [from,to,text] of edits.sort((a,b)=>b[0]-a[0])) html = html.slice(0,from)+text+html.slice(to);
  return html;
}
