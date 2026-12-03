"""Generate 50 original SVG helmet studies; each number has stable geometry."""
from pathlib import Path
import argparse

HEADS = [
 ('丸鉢', '<path d="M8 20C8 2 32 2 32 20ZM4 21H36V25H4Z"/>'),
 ('三角鉢', '<path d="M20 3 35 22H5ZM3 23H37V26H3Z"/>'),
 ('裾広鉢', '<path d="M12 7Q20 1 28 7L33 20 38 25H2L7 20Z"/>'),
 ('短い鍬形', '<path d="M9 21Q9 5 20 5Q31 5 31 21ZM7 7Q9 16 17 15H23Q31 16 33 7L34 18Q28 23 20 20Q12 23 6 18Z"/>'),
 ('長い鍬形', '<path d="M10 22Q10 8 20 8Q30 8 30 22ZM5 2Q8 13 16 15H24Q32 13 35 2L34 17Q28 23 20 19Q12 23 6 17Z"/>'),
 ('三日月前立', '<path d="M9 23Q9 8 20 8Q31 8 31 23ZM3 5Q20 18 37 5Q32 25 20 20Q8 25 3 5Z"/>'),
 ('一本前立', '<path d="M9 22Q9 7 20 7Q31 7 31 22ZM18 2H22V18H18ZM5 23H35V26H5Z"/>'),
 ('扇の前立', '<path d="M10 22Q10 10 20 10Q30 10 30 22ZM20 17 6 6Q20-1 34 6ZM5 23H35V26H5Z"/>'),
 ('左右の翼', '<path d="M10 22Q10 6 20 6Q30 6 30 22ZM10 17 1 5 3 20 12 24ZM30 17 39 5 37 20 28 24Z"/>'),
 ('尖り鉢', '<path d="M20 1 28 10 32 22H8L12 10ZM5 23H35V26H5Z"/>'),
]
FACES = [
 ('面頬なし', '<path d="M7 27H12L10 39 2 35ZM28 27H33L38 35 30 39Z"/>'),
 ('広い面頬', '<path d="M8 27H14L12 40 2 36ZM26 27H32L38 36 28 40ZM15 28H25V34L20 39 15 34Z"/>'),
 ('目の切れ込み', '<path fill-rule="evenodd" d="M9 26H31L29 38 20 43 11 38ZM13 29V32L18 33V30ZM27 29 22 30V33L27 32Z"/><path d="M6 28 11 29 9 39 1 35ZM34 28 29 29 31 39 39 35Z"/>'),
 ('横一文字の目', '<path fill-rule="evenodd" d="M10 26H30L28 39H12ZM14 29H26V32H14Z"/><path d="M6 27 11 29 9 40 1 36ZM34 27 29 29 31 40 39 36Z"/>'),
 ('段のある頬', '<path d="M7 27H13L11 31H3ZM5 33H12L10 37H1ZM27 27H33L37 31H29ZM28 33H35L39 37H30ZM15 28H25L24 35 20 39 16 35ZM12 41H28V44H12Z"/>'),
]

def svg(body, cls=''):
 return f'<svg class="{cls}" viewBox="0 0 40 46" aria-hidden="true" focusable="false">{body}</svg>'

def build():
 cards=[]
 for i,(head,h) in enumerate(HEADS):
  for j,(face,f) in enumerate(FACES):
   n=i*5+j+1;body=h+f
   cards.append(f'''<article class="helmet-card" id="helmet-{n:02}"><h2><a href="#helmet-{n:02}">#{n:02}</a><small>{head}・{face}</small></h2><div class="large-piece">{svg(body)}</div><div class="samples" aria-label="小サイズの比較"><span class="mini">{svg(body)}</span><span class="mini red">{svg(body)}</span><span class="mini reverse">{svg(body)}</span></div><label><input type="checkbox" value="{n:02}"> 候補にする</label></article>''')
 return '''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>兜アイコン50案 | ワラベンチャー</title><link rel="canonical" href="https://warabenture.com/shogi/design/helmets/"><link rel="stylesheet" href="/assets/portal.css"><link rel="stylesheet" href="/assets/helmet-gallery.css"></head><body><header class="site-header wrap"><a class="brand" href="/">ワラベンチャー</a><nav><a href="/shogi/">将棋研究</a></nav></header><main class="wrap gallery"><p class="eyebrow">SHOGI / HELMET STUDIES</p><h1>兜アイコン、50の候補。</h1><p>気に入った番号を教えてください。兜10系統と、顔・頬当て5系統の組み合わせです。すべて単色で描いています。</p><p>大きな図の下に、盤図を想定した小サイズ・朱色・後手向きを並べました。形を見るためのデザイン案で、時代考証を示す資料ではありません。</p><div class="selection" aria-live="polite">選択した候補：<span id="chosen">なし</span></div><div class="helmet-grid">'''+''.join(cards)+'''</div><p><a href="/shogi/">将棋研究へ戻る</a></p></main><script src="/assets/helmet-gallery.js" defer></script></body></html>'''

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',default='.deploy/helmet-gallery/index.html');a=p.parse_args()
 dest=Path(a.output);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(build(),encoding='utf-8')
 print('Generated 50 numbered original helmet SVG studies.')
