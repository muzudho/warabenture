"""編集済みの公開データから囲碁の読み物を生成する。原ログは読み込まない。"""
import argparse
import html
import json
import posixpath
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output-root', type=Path, default=REPO.parent / 'KifuwarabeGoPolypropylene/docs/ref')
parser.add_argument('--tools-root', type=Path, default=REPO.parent / 'KifuwarabeGoPolypropylene/scripts')
args = parser.parse_args()
sys.path.insert(0, str(args.tools_root))
from BoardHtml import render_board, render_replay_data
from CardReplay import parse, play
from ArticleNotes import collapse_notes

data = json.loads((REPO / 'content/research-articles-20261201.json').read_text(encoding='utf-8'))
root = args.output_root.resolve()

def save(relative, text):
    text = collapse_notes(text)
    target = (root / relative).resolve()
    if not target.is_relative_to(root):
        raise ValueError('Output outside public root')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes((text.rstrip()+'\n').replace('\r\n','\n').replace('\n','\r\n').encode('utf-8'))

def load(relative):
    return (root / relative).read_text(encoding='utf-8')

def page(title, body, relative, written=None):
    prefix = posixpath.relpath('.', posixpath.dirname(relative)) + '/'
    return f'''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(title)} | きふわらべの囲碁研究</title><link rel="stylesheet" href="{prefix}articles.css"><script src="{prefix}boards.js" defer></script><script src="{prefix}article-links.js" defer></script></head><body><header><a href="{prefix}index.html">きふわらべの囲碁研究</a></header><main>{body}</main><footer>執筆：{written or data['date']} ／ きふわらべの囲碁研究</footer></body></html>'''

def group(board, size, vertex):
    columns='ABCDEFGHJKLMNOPQRST'
    start=(int(vertex[1:])-1)*size+columns.index(vertex[0])
    stones={start};todo=[start];liberties=set()
    while todo:
        p=todo.pop();x,y=p%size,p//size
        for xx,yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if not (0<=xx<size and 0<=yy<size):continue
            q=xx+size*yy
            if board[q]=='.':liberties.add(q)
            elif board[q]==board[start] and q not in stones:stones.add(q);todo.append(q)
    return stones,liberties

figure_count=0
for article in data['articles']:
    relative=article['path']; prefix=posixpath.relpath('.',posixpath.dirname(relative))+'/'
    written=article.get('date',data['date'])
    label='実戦棋譜分析' if article['kind']=='game-analysis' else '開発の読み物'
    listing='game-analysis/index.html' if article['kind']=='game-analysis' else 'development/index.html'
    body=f'<nav aria-label="パンくず"><a href="{prefix}index.html">囲碁研究</a> / <a href="{prefix}{listing}">{label}</a></nav><p class="eyebrow">{label}</p><h1>{html.escape(article["title"])}</h1>'
    if article.get('metadata'):
        body+='<p>'+ '<br>'.join('<strong>'+html.escape(k)+'：</strong>'+html.escape(v) for k,v in article['metadata'].items())+'</p>'
    if 'game' in article:
        game=article['game']
        body+=f'<p><strong>対局日時：</strong><time datetime="{game["datetime"]}">{game["label"]}</time><br><strong>対局：</strong>黒きふわらべ、白{game["opponent"]}。通常CGOS・{game["id"]}・９路・コミ７・112手<br><strong>結果：</strong>{game["result"]}</p>'
    body+=f'<p class="small">執筆：{html.escape(data["author"])} ／ 執筆日：{written}</p><p class="lead">{html.escape(article["lead"])}</p><details class="article-note"><summary>検証上の注記</summary><p>{html.escape(article["notice"])}</p></details>'
    if 'game' in article:body+='<p class="small">黒きふわらべ、白plum。以下のJ1・E1は検討分岐であり、実戦のA7・J1とは区別します。</p>'
    local_index=0
    for section in article['sections']:
        body+='<h2>'+html.escape(section['heading'])+'</h2>'
        body+=''.join('<p>'+html.escape(p)+'</p>' for p in section['paragraphs'])
        for figure in section.get('figures',[]):
            size,board,_,_=parse(figure['diagram'])
            frames=[''.join(board)];moves=[]
            for move_index,(color,vertex) in enumerate(figure['moves']):
                is_pass = vertex.lower() == 'pass'
                if is_pass:
                    board = board.copy()
                    move = {'color':'黒' if color=='B' else '白', 'point':None, 'vertex':'パス'}
                else:
                    board,move=play(board,size,color,vertex)
                current=''.join(board)
                if not is_pass and len(frames)>1 and current==frames[-2]:raise ValueError('Simple ko in published variation')
                frames.append(current);moves.append(move)
                if move_index<len(figure.get('expected',[])):
                    assert board==parse(figure['expected'][move_index])[1], 'Diagram / variation mismatch'
            if article['path'].endswith('20261201-plum-1707770/index.html'):
                initial=parse(figure['diagram'])[1]
                assert len(group(initial,size,'J2')[0])==5
                assert len(group(list(frames[1]),size,'J1')[0])==9
                assert frames[1].count('x')-frames[2].count('x')==9
            if 'three-liberty' in article['path'] and figure['moves']==[['B','G4']]:
                assert len(group(board,size,'G4')[1])==3
            if 'local-defense' in article['path'] and figure['moves']==[['B','A1']]:
                try:play(board,size,'W','C1')
                except ValueError:pass
                else:raise AssertionError('Expected suicide in fixed pocket')
            payload_id=f'research-replay-{local_index}'
            marks={0:'解説の開始局面',**{i+1:move['color']+' '+move['vertex'] for i,move in enumerate(moves)}}
            rendered=render_board(figure['diagram'],board_size=size,replay_ply=0,show_legend=local_index==0,replay_start=0,replay_end=len(moves),replay_marks=marks)
            rendered=rendered.replace('class="go-replay"',f'class="go-replay" data-replay-id="{payload_id}"')
            rendered=rendered.replace('aria-label="解説範囲の手数"','aria-label="検討手順の手数"')
            payload=render_replay_data({'size':size,'frames':frames,'moves':moves,'incomplete':False}).replace('id="go-replay-data"',f'id="{payload_id}"')
            body+=f'<figure>{rendered}<figcaption>{html.escape(figure["caption"])}</figcaption><p class="go-replay-note">シークバーの０手目は、この説明図の開始局面です。実戦全体の手数とは別に、検討する手順だけを再生します。</p>{payload}</figure>'
            local_index+=1;figure_count+=1
    body+='<h2>関連する読み物</h2><ul>'+''.join(f'<li><a href="{prefix}{link["path"]}">{html.escape(link["title"])}</a></li>' for link in article['related'])+'</ul>'
    body+='<p class="small">検証値は本文に記載した日時・対象実装・局面・継続方針の範囲です。実験で通ったことと、現在の配布版の性能や正式な勝率は区別してください。</p>'
    save(relative,page(article['title'],body,relative,written))

development=[a for a in data['articles'] if a['kind']=='development']
development_body='<p class="eyebrow">開発の読み物</p><h1>開発の読み物</h1><p class="lead">うまくいった改善も、見送った案も。きふわらべの実装と検証を、盤面と一緒に振り返ります。</p><ul class="card-list">'
for article in reversed(development):
    development_body+=f'<li><a href="{posixpath.relpath(article["path"],"development")}">{html.escape(article["title"])}</a><p>{article.get("date",data["date"])} ／ {html.escape(article["lead"])}</p></li>'
development_body+='</ul><p><a href="../index.html">囲碁研究へ戻る</a></p>'
save('development/index.html',page('開発の読み物',development_body,'development/index.html'))

article=next(a for a in data['articles'] if a['kind']=='game-analysis')
link=f'<li><a href="{article["path"]}">{html.escape(article["title"])}</a><p><time datetime="{article["game"]["datetime"]}">{article["game"]["label"]}</time><br>{html.escape(article["lead"])}</p></li>'
for relative,base in [('game-analysis/index.html','game-analysis'),('game-analysis/2026/12/index.html','game-analysis/2026/12')]:
    local_link=link.replace(article['path'],posixpath.relpath(article['path'],base))
    if (root/relative).exists():
        text=load(relative)
        if posixpath.relpath(article['path'],base) not in text:text=text.replace('<ul class="card-list">','<ul class="card-list">'+local_link,1)
    else:
        text=page('2026年12月の実戦棋譜分析','<p class="eyebrow">実戦棋譜分析</p><h1>2026年12月</h1><ul class="card-list">'+local_link+'</ul><p><a href="../../index.html">実戦棋譜分析へ戻る</a></p>',relative)
    save(relative,text)
relative='game-analysis/2026/index.html'
text=load(relative)
if '12/index.html' not in text:text=text.replace('<ul>','<ul><li><a href="12/index.html">12月の分析</a></li>',1)
save(relative,text)
text=load('game-analysis/index.html')
if '2026/12/index.html' not in text:text=text.replace('</ul>','<li><a href="2026/12/index.html">2026年12月</a></li></ul>',1)
save('game-analysis/index.html',text)
text=load('index.html')
if 'development/index.html' not in text:text=text.replace('</nav>','<a href="development/index.html">開発の読み物</a></nav>',1)
save('index.html',text)
print(f'Generated {len(data["articles"])} public articles; verified {figure_count} interactive figures and key capture/liberty examples.')
