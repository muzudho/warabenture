import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseStoneSgf, editStoneSgf } from '../docs/assets/vendor/kifuwarabe-studio-0.4.0/shared/stone-sgf.js';
import { readCommentary } from '../docs/assets/vendor/kifuwarabe-studio-0.4.0/shared/commentary-markdown.js';

const files = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const origin = 'https://warabenture.com';
const normalize = text => text.replaceAll('\r\n','\n');
const hash = text => createHash('sha256').update(text).digest('hex');
const escapeSgf = text => String(text).replaceAll('\\','\\\\').replaceAll(']','\\]');
function property(name, values) {
  if (!values.length) return '';
  return name + values.map(value => {
    if (name !== 'LB') return `[${escapeSgf(value)}]`;
    const separator=value.indexOf(':');
    return `[${escapeSgf(value.slice(0,separator+1))}${escapeSgf(value.slice(separator+1)).replaceAll(':','\\:')}]`;
  }).join('');
}
const decodeHtml = text => text.replace(/&(?:lt|gt|amp|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, entity => {
  const key = entity.slice(1,-1);
  if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2),16));
  if (key.startsWith('#')) return String.fromCodePoint(Number(key.slice(1)));
  return {lt:'<',gt:'>',amp:'&',quot:'"',apos:"'",nbsp:' '}[key.toLowerCase()] ?? entity;
});
const plainText = html => decodeHtml(html.replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
const attr = (tag, key) => {
  const match = new RegExp(`\\s${key}=(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return match ? decodeHtml(match[1] ?? match[2]) : undefined;
};
const displayPoint = (index, size) => String.fromCharCode(97+index%size, 97+size-1-Math.floor(index/size));
const fullBoard = (frame, size) => Array.from({length:size}, (_,row)=>frame.slice((size-1-row)*size,(size-row)*size)).join('').split('').map(value=>({x:'B',o:'W','.':''})[value]);

function setup(frame,size) {
  return property('AB',[...frame].flatMap((value,index)=>value==='x'?[displayPoint(index,size)]:[])) +
    property('AW',[...frame].flatMap((value,index)=>value==='o'?[displayPoint(index,size)]:[]));
}

function readBoard(figure) {
  const boardTag = figure.match(/<div\b[^>]*class="[^"]*\bgo-board\b[^"]*"[^>]*>/)?.[0];
  const diagram = figure.match(/<div\b[^>]*class="[^"]*\bgo-text\b[^"]*"[^>]*>\s*<pre>\s*<code[^>]*>([\s\S]*?)<\/code>/)?.[1];
  if (!boardTag) return null;
  const size = Number(attr(boardTag,'data-board-size'));
  const dead = JSON.parse(attr(boardTag,'data-dead-points') ?? '[]');
  if (diagram === undefined) {
    if (!Number.isInteger(size)||size<2||size>25) return null;
    const start=figure.indexOf(boardTag)+boardTag.length;
    const markup=figure.slice(start,figure.indexOf('</div>',start));
    if (/go-unspecified|go-pattern-symbol/.test(markup)) return null;
    const axes=[...markup.matchAll(/<span class="go-coordinate"[^>]*>([\s\S]*?)<\/span>/g)].map(match=>plainText(match[1]));
    const ranks=axes.slice(0,size).map(Number), columns=axes.slice(size+1);
    if (ranks.some((rank,index)=>rank!==size-index)||columns.join('')!==files.slice(0,size)) return null;
    const cells=[...markup.matchAll(/<span class="go-point(?:\s[^"]*)?"[^>]*>([\s\S]*?)(?=<span class="go-(?:point|coordinate)\b|$)/g)];
    if(cells.length!==size**2)return null;
    const extraLabels=new Map();
    const values=cells.map((cell,index)=>{
      const stone=cell[1].match(/class="go-stone\s+go-(black|white)\b/);
      const candidate=cell[1].match(/<span class="go-candidate"[^>]*>([\s\S]*?)<\/span>/)?.[1];
      if(candidate)extraLabels.set((size-1-Math.floor(index/size))*size+index%size,plainText(candidate));
      return stone?(stone[1]==='black'?'x':'o'):'.';
    });
    return {size,columns,rows:ranks.map((rank,index)=>({rank,values:values.slice(index*size,(index+1)*size)})),dead,extraLabels};
  }
  const lines = decodeHtml(diagram).trimEnd().split(/\r?\n/);
  const columns = lines.at(-1).trim().split(/\s+/);
  const rows = lines.flatMap(line=> {
    const match = /^\s*(\d+)\s*\|(.*?)\|/.exec(line);
    return match ? [{rank:Number(match[1]), values:match[2].trim().split(/\s+/)}] : [];
  });
  if (!rows.length || columns.some(column=>column.length!==1||!files.includes(column)) || rows.some(row=>row.values.length!==columns.length)) return null;
  return {size,columns,rows,dead};
}

function readPoints(board,size) {
  const entries = [];
  for (const {rank,values} of board.rows) for (const [column,value] of values.entries()) {
    const x = files.indexOf(board.columns[column]);
    if (x<0 || x>=size || rank<1 || rank>size) return null;
    entries.push({index:(rank-1)*size+x,value});
  }
  return entries;
}

function legacyFigureSgf(figure,recordMap,title) {
  const board = readBoard(figure);
  if (!board) return null;
  const replay = figure.match(/<div\b[^>]*class="[^"]*\bgo-replay\b[^"]*"[^>]*>/)?.[0];
  const explicitKey = replay && (attr(replay,'data-replay-source') || attr(replay,'data-replay-id'));
  const inlineKeys = replay ? [...figure.matchAll(/<script\b[^>]*type="application\/json"[^>]*id="([^"]+)"[^>]*>/g)].map(match=>match[1]).filter(key=>recordMap.has(key)) : [];
  const key = replay && (explicitKey || (inlineKeys.length===1?inlineKeys[0]:'go-replay-data'));
  const data = key && recordMap.get(key);
  const size = data?.size ?? board.size;
  if (!Number.isInteger(size) || size<2 || size>25) return null;
  const points = readPoints(board,size);
  if (!points) return null;
  const step = replay ? Number(attr(replay,'data-origin') ?? 0) : 0;
  const labels = new Map(board.extraLabels);
  for (const {index,value} of points) if (!/^[xoXO.]$/.test(value)) labels.set(index,value);
  let frames,moves,dead;
  if (replay) {
    if (!data || !Array.isArray(data.frames) || !Array.isArray(data.moves) || data.frames.length!==data.moves.length+1 || !data.frames[step]) return null;
    frames=data.frames; moves=data.moves; dead=data.deadStones ?? {};
    if (frames.some(frame=>typeof frame!=='string'||frame.length!==size**2||!/^[xo.]+$/.test(frame))) return null;
    for (const {index,value} of points) if (/^[xoXO.]$/.test(value) && frames[step][index]!==value.toLowerCase()) return null;
  } else {
    if (points.length!==size**2 || new Set(points.map(point=>point.index)).size!==size**2 || points.some(point=>/^[?<>@()]$/.test(point.value))) return null;
    const frame=Array(size**2).fill('.');
    for (const {index,value} of points) if (/^[xoXO]$/.test(value)) frame[index]=value.toLowerCase();
    frames=[frame.join('')]; moves=[]; dead={};
  }
  let sgf='(;GM[1]FF[4]CA[UTF-8]SZ['+size+']'+property('GN',[title])+setup(frames[0],size);
  let previousDim=false;
  for (let index=0;index<frames.length;index++) {
    if (index) {
      const move=moves[index-1];
      if (!['黒','白'].includes(move.color) || (move.point!==null && (!Number.isInteger(move.point)||move.point<0||move.point>=size**2))) return null;
      sgf+=';'+(move.color==='黒'?'B':'W')+'['+(move.point===null?'':displayPoint(move.point,size))+']';
    }
    const markers=new Map(index===step?labels:[]);
    const dim=dead[String(index)] ?? (index===step?board.dead:[]);
    if (!Array.isArray(dim)||dim.some(point=>!Number.isInteger(point)||point<0||point>=size**2||frames[index][point]==='.')) return null;
    for (const point of dim) markers.set(point,'×');
    sgf+=property('LB',[...markers].map(([point,label])=>`${displayPoint(point,size)}:${label}`));
    if (dim.length||previousDim) sgf+=property('DD',dim.length?Array.from(new Set(dim),point=>displayPoint(point,size)):['']);
    previousDim=dim.length>0;
  }
  sgf+=')\n';
  const parsed=parseStoneSgf(sgf,'go');
  if (parsed.frames.length!==frames.length || parsed.frames.some((frame,index)=>frame.board.join(',')!==fullBoard(frames[index],size).join(','))) return null;
  const caption=plainText(figure.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1]??'') || title;
  const safeCaption=caption.replaceAll('<','&lt;').replaceAll('>','&gt;');
  const commentary=`# ${title.replaceAll('<','&lt;').replaceAll('>','&gt;')}\n\n## <span data-replay-at="game:${step}" data-replay-keyframe="${step}"><a href="#replay-board" data-replay-ply="${step}">${step===0?'開始局面':`${step}手目`}</a></span>\n\n<span data-replay-at="game:${step}">${safeCaption}</span>\n`;
  if(!readCommentary(commentary).pieces.some(piece=>piece.at.includes(step)))return null;
  return {sgf,commentary,step,replayKey:replay&&!explicitKey&&key!=='go-replay-data'?key:undefined};
}

async function annotateRegions(html,article,attachments,loadSource) {
  const tags=[...html.matchAll(/<div\b[^>]*data-article-replay="go"[^>]*data-go-regions='([^']*)'[^>]*>/g)];
  for (const match of tags.reverse()) {
    const source=attr(match[0],'data-kifu');
    const url=new URL(source,origin+'/'+article);
    if(url.origin!==origin)continue;
    let sgf=await loadSource(url.pathname);
    let record=parseStoneSgf(sgf,'go');
    const original=record.frames.map(frame=>frame.board.join(','));
    for(const [step,region] of Object.entries(JSON.parse(match[1])))for(const [number,coordinate] of region.points.entries()){
      const parts=/^([A-Z])(\d+)$/.exec(coordinate);
      const x=record.files.indexOf(parts?.[1]), y=record.ranks.indexOf(parts?.[2]);
      if(x<0||y<0||record.frames[Number(step)].board[y*record.size+x])throw Error('Region is not an empty point: '+article+' '+coordinate);
      const index=y*record.size+x;
      const eye=['W','B'].find(color=>region.eyes?.[color]?.includes(coordinate));
      if(eye) {sgf=editStoneSgf(sgf,record,Number(step),index,{tool:'territory-pen',color:eye+'d'});record=parseStoneSgf(sgf,'go');}
      else if(region.candidates?.includes(coordinate)){sgf=editStoneSgf(sgf,record,Number(step),index,{tool:'mark-pen'});record=parseStoneSgf(sgf,'go');}
      sgf=editStoneSgf(sgf,record,Number(step),index,{tool:'label-number',label:String(number+1)});record=parseStoneSgf(sgf,'go');
    }
    if(record.frames.length!==original.length||record.frames.some((frame,index)=>frame.board.join(',')!==original[index]))throw Error('Region conversion changed board: '+article);
    const name='study-'+hash(sgf).slice(0,12)+'.sgf';
    attachments.set(name,sgf);
    const tag=match[0].replace(/data-kifu="[^"]*"/,`data-kifu="${name}"`).replace(/ data-go-regions='[^']*'/,'');
    html=html.slice(0,match.index)+tag+html.slice(match.index+match[0].length);
  }
  return html;
}

export async function migrateArticle(before,article,loadSource=path=>readFile('docs'+path,'utf8')){
  const counts={region:0,legacy:0,skipped:0};
  const attachments=new Map();
  let after=await annotateRegions(before,article,attachments,loadSource);
  counts.region+=attachments.size;
  const title=plainText(after.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]??'囲碁の盤図');
  const recordMap=new Map();
  for(const match of after.matchAll(/<script\b[^>]*type="application\/json"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/script>/g)){
    try{ const data=JSON.parse(match[2]);if(data.frames&&data.moves)recordMap.set(match[1],data); }catch{/* other scripts are unrelated */}
  }
  // Existing shared article-replay figures already have a portable source.
  const modern=new Set([...after.matchAll(/<div\b[^>]*data-article-replay="go"[^>]*>\s*(?=<figure)/g)].map(match=>match.index+match[0].length));
  const figures=[...after.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)];
  for(const match of figures.reverse()){
    if(modern.has(match.index)||!match[0].includes('go-board')||match[0].includes('data-studio-kifu='))continue;
    let converted;
    try{converted=legacyFigureSgf(match[0],recordMap,title);}catch{converted=null;}
    if(!converted){counts.skipped++;continue;}
    const sgfName='study-'+hash(converted.sgf).slice(0,12)+'.sgf';
    const noteName='study-'+hash(converted.commentary).slice(0,12)+'.md';
    attachments.set(sgfName,converted.sgf);attachments.set(noteName,converted.commentary);
    let figure=match[0].replace(/^<figure\b/,`<figure data-studio-kifu="${sgfName}" data-studio-commentary="${noteName}" data-studio-step="${converted.step}"`);
    if(converted.replayKey)figure=figure.replace(/<div\b(?=[^>]*class="[^"]*\bgo-replay\b)/,`<div data-replay-id="${converted.replayKey}"`);
    after=after.slice(0,match.index)+figure+after.slice(match.index+match[0].length);
    counts.legacy++;
  }
  if(after===before)return {after,attachments,counts};
  if(after.includes('data-studio-kifu=')&&!after.includes('/assets/go-board-controls.js')){
    after=after.replace('</head>','<script type="module" src="/assets/go-board-controls.js"></script></head>');
  }
  return {after,attachments,counts};
}

async function run() {
const manifest=[];
const plans=[];
const counts={region:0,legacy:0,skipped:0};
for(const relative of await readdir('docs/go',{recursive:true})){
  if(!relative.endsWith('index.html'))continue;
  const article='go/'+relative.replaceAll('\\','/');
  const path=join('docs',article);
  const before=await readFile(path,'utf8');
  if(!before.includes('data-go-regions=')&&!before.includes('class="go-board"')&&!before.includes('class="go-board '))continue;
  const {after,attachments,counts:result}=await migrateArticle(before,article);
  for(const key of Object.keys(counts))counts[key]+=result[key];
  if(after===before)continue;
  const paths=[];
  for(const [name,text] of attachments){
    const output=join(dirname(path),name);
    const existing=await readFile(output,'utf8').catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
    if(existing!==null&&existing!==text)throw Error('Attachment content conflicts: '+output);
    paths.push(posix.join(posix.dirname(article),name));
  }
  manifest.push({article,before:hash(normalize(before)),after:hash(normalize(after)),attachments:paths});
  plans.push({path,after,attachments});
}
await mkdir('.deploy',{recursive:true});
await writeFile('.deploy/go-studio-migration.json',JSON.stringify({counts,articles:manifest},null,2)+'\n');
for(const {path,after,attachments} of plans){
  for(const [name,text] of attachments)await writeFile(join(dirname(path),name),text,'utf8');
  await writeFile(path,after,'utf8');
}
console.log({articles:manifest.length,...counts,attachments:manifest.reduce((total,item)=>total+item.attachments.length,0)});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
