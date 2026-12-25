# キャラクター素材の引き継ぎ（2026年12月20日）

## つめらんだむし（B案採用済み）

「詰め＋爪＋らんだむし」。らんだむしに一手詰めだけを追加したキャラクターとしてユーザーが指定し、B案を採用。

緑と生成りの丸いいもむし。垂れ気味の葉先状の触角、絵文字風の目と口。前足それぞれに茶色い二本の小さな鉤爪。らんだむしと共通の和紙・水彩風。普段はぽやんとし、一手詰めを見つけたときに爪を見せる演出案。

- 採用イメージボード：`output/imagegen/tsumerandamushi/concept-b-v1.png`
- 保存する別案：`output/imagegen/tsumerandamushi/concept-a-v1.png`、`output/imagegen/tsumerandamushi/concept-c-v1.png`
- 制作記録・プロンプト：`output/imagegen/tsumerandamushi/README.md`

単独の対局者画像・サイト登録・記事適用は未実施。従来の酢昆ぶしの役から「ランダムムーブ＋一手詰め」をつめらんだむしへ変更する意向。酢昆ぶしの画像・設定は保持し、その他のn手詰めへの割り当ては未決定。

## らんだむし（A案採用済み）

「ランダム＋虫」のダジャレ。ユーザーがランダムムーブ用に、わらべもちより弱いキャラクターとして指定。A案が名前から思い浮かべるイメージに近いとして採用。

淡い緑と生成りの丸いいもむし。丸い体節、小さな足、垂れ気味の触角、点の目と小さな丸い口。水彩・和紙の紙人形風。

- 採用イメージボード：`output/imagegen/randamushi/concept-a-v1.png`
- 保存する別案：`output/imagegen/randamushi/concept-b-v1.png`、`output/imagegen/randamushi/concept-c-v1.png`
- 制作記録・プロンプト：`output/imagegen/randamushi/README.md`

対局者用の単独ポートレートとサイト登録は未実施。既存のわらべもちの割り当ては変更していない。わらべもちとの具体的な適用条件の整理は今後の作業。

## 酢紺ぶし（採用済み）

紙人形のような武士姿、酢昆布の頭、絵文字風の目と口。絶対に勝とうとするいかつい表情。対局時は帽子を被らず三度笠を手に抱える。「ランダムムーブに n 手詰めが付いただけ」の設定全般を表すキャラクター。

イメージボードAを選択。着席・写真風ポートレート v6 をユーザーが採用。盤の一辺に正対して椅子に座り、盤を見る姿を斜め横の低めのカメラから撮影した構図。盤は実寸1:1に近い正方形。

- 採用原画：`output/imagegen/sukonbushi/portrait-seated-photo-v6.png`
- サイト用素材（480×672）：`docs/assets/characters/sukonbushi-portrait-v6.png`
- 表示想定：120×168。
- 設定・プロンプト・制作履歴：`output/imagegen/sukonbushi/README.md`
- A/B/Cイメージボードと全旧版を保持。

サイトでの表記は最新のユーザー指定に合わせて「酢紺ぶし」、キャラクターIDは `sukonbushi`。ランダムな合法手選択に自分の勝ち手・詰めの探索だけを加えた対局者に適用する。連珠では即勝ち機能だけの設定（シリコン＃１４の試験02）や即勝ち優先を追加した旧版（＃３・＃４・＃９）が該当する。思考設定の根拠が得られる対局者の未設定画像を置き換える。制作履歴の旧表記「酢昆ぶし」は原資料の表記として保存する。

連珠GUIとAIエンジンを作成するチャットで、組み込みの imagegen を使って作成したオリジナルの画像素材。

## キャラクター未設定時の Alternative Image

採用案は v4。椅子に座って机の盤に向かう女の子を、対戦相手の席から外れた斜め前、少し下から見た構図。暖色の窓の逆光で顔は影になり、髪と肩の縁に光が当たる。縦横比は横5：縦7。背景は窓を含む不透過の画像。

- 原画（1060×1484）：`output/imagegen/character-placeholder/girl-board-front-oblique-source-v4.png`
- 素材（480×672）：`output/imagegen/character-placeholder/girl-board-front-oblique-480x672-v4.png`
- 表示用（120×168）：`output/imagegen/character-placeholder/girl-board-front-oblique-120x168-v4.png`

v1〜v3は旧案。

## わらべもち

柔らかいわらび餅の頭、絵文字風の目と口、紙人形風の和服。体に巻いた紐でつまようじ一本を背負う。

囲碁・将棋・連珠・チェスに共通して登場する、ルールを覚えたばかりの初心者キャラクター。一手勝ちを狙わず、駒や石を動かして遊ぶ。

イメージボードはA・B・Cの全案を採用。

- `output/imagegen/warabemochi/concept-a-v1.png`
- `output/imagegen/warabemochi/concept-b-v1.png`
- `output/imagegen/warabemochi/concept-c-v1.png`

## DATA板の対局者画像

2026年12月20日、採用済みのイメージボードを参照して組み込み imagegen で描いた縦長のわらべもちの画像を追加。

- 原画：`output/imagegen/warabemochi/portrait-v1.png`
- サイト素材：`docs/assets/characters/warabemochi-portrait-v1.png`

生成指示：わらび餅の柔らかな頭・きな粉、絵文字風の顔、桜模様の紙人形風和服、赤い帯と紐、背中のつまようじを維持した、暖かいクリーム色の背景の縦長5:7の単独ポートレート。文字・パネル・他の人物を描かず、120×168pxでの表示でも識別しやすくする。

imagegen に渡したプロンプト：

> Create a SINGLE original character portrait asset for Warabenture's board-game match player portraits, inspired by the approved character design boards provided as reference. Character: Warabemochi (わらべもち), a cute soft translucent golden-beige Japanese warabi-mochi with a light kinako dusting for the head, simple dot eyes and small friendly emoji mouth, paper-doll textured ivory Japanese kimono with subtle pink flowers, muted red obi and simple cord wrapped around body, one wooden toothpick strapped diagonally behind the back and visible over shoulder. A cheerful, slightly naive beginner who enjoys playing board games. Frontal three-quarter portrait, seated or standing, show head and upper body with the toothpick and kimono visibly recognizable at small 120×168 pixels. Centered, ample space above and around silhouette, framed in a vertical 5:7 composition suitable for cropping to 480×672. Soft warm cream background, delicate hand-painted watercolor paper texture and pastel warm light, consistent with the three references. No lettering, no text, no names, no panels, no montage, no other characters, no game board obstructing the character. Use the design references as visual identity, not as layout. Friendly Japanese illustrated website asset.

`scripts/article-data.mjs` の `setArticlePlayerCharacters(html, players)` で、順番に `side`（先手・後手など）、`name`、`character` を指定すると、DATA板に共通の対局者画像を出力できる。キャラクターIDは `unassigned`（キャラクター未設定）、`warabemochi`（わらべもち）、`sukonbushi`（酢紺ぶし）。

表示用の対局者名と付加情報は `name` と `additionalInfo`（文字列の配列）で指定できる。棋譜の登録名のみを渡した場合は `scripts/player-identity.mjs` が既知のモデル名と設定を分ける。詰めの手数を `mateDepth` で指定すると「１手詰めを見逃さない」などの説明を付加情報に表示する。棋譜は編集しない。明示した名前・付加情報を優先する。

`npm run build:self-play-players` は４ゲームの自己対局記事を確認し、棋譜の対局者名と記事の対局条件から分かる範囲で画像を追加する。ランダムムーブと確認できた側にわらべもちを、詰め・即勝ち優先のみと確認できた側に酢紺ぶしを使う。対局者が記録されていない作図・死活研究には対局者を設定しない。既に指定したキャラクターは再実行時にも保持し、酢紺ぶしの条件に合う未設定画像は更新する。共通素材を一般公開した後は、定期公開処理でも新規自己対局記事に適用する。
