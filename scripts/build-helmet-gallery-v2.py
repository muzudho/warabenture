"""Fifty silhouette studies focused on the generated Gold helmet's curved crest and cheeks."""
from pathlib import Path
import runpy,re

base=runpy.run_path(str(Path(__file__).with_name('build-helmet-gallery.py')))
g=base['build'].__globals__
heads=[]
for name,tip,top,inner,thick in [
 ('基準の大きな反り',2,3,12,4),('短めの反り',5,6,14,4),
 ('上へ立つ反り',7,1,13,4),('横へ開く反り',1,6,12,4),
 ('丸い反り',3,4,11,5),('太い反り',3,3,12,6),
 ('細めの反り',3,3,12,3),('小ぶりな反り',6,7,15,3),
 ('高い曲線',4,1,11,4),('幅広い曲線',1,3,10,5)]:
 # One continuous U-shaped crest, with its inner edge cut out to the wood.
 right=40-tip
 crest=f'<path d="M{tip} {top}Q{inner} {top-1} 14 10Q9 22 20 22Q31 22 26 10Q{40-inner} {top-1} {right} {top}Q{right-6} 10 {right-7} 17Q30 {27+thick} 20 {27+thick}Q10 {27+thick} {tip+7} 17Q{tip+6} 10 {tip} {top}Z"/>'
 dome='<path d="M10 25Q10 13 20 13Q30 13 30 25L27 30H13Z"/>'
 # Leave a clear wood-colored arc between crest and central helmet, as in the board.
 heads.append((name,dome+crest))
faces=[]
for name,wide,drop,face in [('広い頬当て',1,40,False),('短い頬当て',3,37,False),('外へ開く頬',0,39,False),('長い頬当て',2,43,False),('面のある頬当て',1,40,True)]:
 cheeks=f'<path fill-rule="evenodd" d="M8 27 15 30 12 {drop} {wide} {drop-4}ZM10 31 6 {drop-5} 10 {drop-3} 12 32ZM32 27 25 30 28 {drop} {40-wide} {drop-4}ZM30 31 34 {drop-5} 30 {drop-3} 28 32Z"/>'
 mask='<path d="M16 30H24L25 38H15Z"/>' if face else '<path d="M16 31H24V39H16Z"/>'
 chin='<path fill-rule="evenodd" d="M14 39Q20 42 26 39L28 45Q20 47 12 45ZM16 42 15 44H25L24 42Z"/>'
 faces.append((name,cheeks+mask+chin))
g['HEADS']=heads;g['FACES']=faces
page=base['build']()
page=page.replace('https://warabenture.com/shogi/design/helmets/','https://warabenture.com/shogi/design/helmets-v2/')
page=page.replace('兜アイコン50案','金の兜アイコン・追加50案').replace('兜アイコン、50の候補。','imagegen の金に寄せた、追加50案。')
page=page.replace('兜10系統と、顔・頬当て5系統の組み合わせです。','上へ反る一体の角10案と、外へ広がる頬当て5案の組み合わせです。前回とは別の B01〜B50 です。')
page=re.sub(r'helmet-(\d{2})',r'helmet-B\1',page)
page=re.sub(r'#(\d{2})',r'#B\1',page)
page=re.sub(r'value="(\d{2})"',r'value="B\1"',page)
page=page.replace('<div class="selection"','<p><a href="/shogi/design/helmets/">前の50案を見る</a></p><div class="selection"')
dest=Path('.deploy/helmet-gallery-v2/index.html');dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(page,encoding='utf-8')
print('Generated B01-B50: swept crest and flared cheek armor.')
