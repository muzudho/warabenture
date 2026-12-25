# 酢昆ぶし：イメージボード（2026-12-20）

## 採用版

ユーザーが着席・写真風ポートレート v6 を採用。

- 原画：`output/imagegen/sukonbushi/portrait-seated-photo-v6.png`
- サイト用素材（480×672、表示想定120×168）：`docs/assets/characters/sukonbushi-portrait-v6.png`
- 全イメージボード・旧版・途中案を保持。
- サイトコードへの登録と記事への適用は未実施。

## 着席・写真風ポートレート

`portrait-seated-photo-v6.png`：盤の一辺に対して体・椅子を正対させる配置を指定し、その配置を斜め横から撮影する構図へ調整。組み込み image_gen。正面になった途中案は `portrait-seated-photo-v6-front-study.png` に保存。旧版も保持。

v6配置修正プロンプト：

Edit this photograph to correct the physical PLAYER-BOARD ALIGNMENT. Sukonbushi must sit centered directly opposite the MIDPOINT OF ONE EDGE of the square board, facing that edge straight-on, as a real board-game player. His shoulder line, chair back, hips and lap-held hat are PARALLEL to the board edge nearest him. His body's forward axis is PERPENDICULAR to that edge and passes through the board center. He must NOT sit at a corner or face a diagonal of the board. Physically reposition/rotate the square board and adjust chair/body if needed to achieve this. Camera remains a separate observer at a 35-45 degree diagonal to the player-board axis, low near tabletop, seeing a three-quarter view of character AND board. Thus board's edge nearest player and his shoulder/chair line share the same perspective vanishing direction; the square board and chair are in the same aligned coordinate system. Show the full compact square board with all four corners in the lower foreground, same size as reference, normal perspective. Character gazes at its center, slight head inclination, alert fierce expression. Preserve exact kombu character identity, layered powdered square seaweed head, emoji face, indigo washi paper kimono with cream wave sleeves, beige hakama, straw sandogasa held in both hands in lap, seated wooden chair, warm Japanese room and window, photoreal handcrafted materials, vertical 5:7. Rebuild coherent scene geometry rather than just turning his head. No extra people, no text.

v6カメラ修正プロンプト（正面途中案を参照）：

Rephotograph this EXACT ALIGNED SCENE from a different camera location. The reference correctly shows the character seated centered squarely to one edge of the board. LOCK this physical relationship: character, chair and square board are ONE RIGID GROUP, do not rotate the board relative to the character. Move ONLY THE CAMERA around this rigid scene by 40 degrees to the viewer's LEFT, maintaining low tabletop height. Result must be a strong THREE-QUARTER SIDELINE VIEW, not frontal. See the left side of chair and left side thickness of kombu head, asymmetrical shoulders. The board and chair rotate together in image perspective. Board far edge nearest the character must run parallel in perspective to his chair-back horizontal bar and shoulders; he still faces edge midpoint, never a board corner. His gaze is down along the board central axis. The board is square physical 1:1, all four corners visible, its edges now run diagonally across image because camera moved; board grid follows same vanishing directions as chair. Composition character upper center-left, square board lower center-right. Preserve head design, fierce emoji face, powdered kombu, indigo paper kimono, cream wave sleeves, beige hakama, sandogasa held in lap, wooden chair, warm room/window, realistic miniature photograph, vertical 5:7. This is a substantial 40-degree camera orbit, NOT simply tilting the photograph or turning the character's head. No text.

`portrait-seated-photo-v5.png`：v4の斜め構図を維持し、盤の実寸縦横比を1:1に近づけ、四隅が画面内に収まるよう調整。組み込み image_gen で編集。旧版保持、採用未決定。

v5編集プロンプト：

Precisely edit ONLY the wooden game board geometry in the reference photograph. The physical board must have an approximately 1:1 SQUARE top surface, equal real-world length and width, rather than the elongated rectangular board currently extending off the right edge. Shorten its long dimension and position the compact square board so ALL FOUR CORNERS and the ENTIRE perimeter are visible within the lower foreground with small margins, especially the far right corner. Preserve natural oblique perspective and foreshortening: a real square board seen diagonally, NOT a screen-aligned square, not a flat overlay. Its grid has the same number of evenly spaced lines in both directions, square cells in world space. Board remains on the table directly in front of the character, rotated diagonally with a near corner toward camera, top face clearly visible. Use coherent perspective, wood grain, joinery, thickness, contact shadow and warm lighting. Keep the approved side-diagonal low camera viewpoint, SAME seated Sukonbushi pose and face, gaze toward center of board, entire kombu head, emoji features, paper kimono, held straw hat, chair, background and vertical 5:7 framing. Do not change character design or room. No text or additional objects. The only material change is compact physically square board proportions and fitting its full perimeter into frame.

`portrait-seated-photo-v4.png`：対局者席の正面から外れた斜め横の撮影位置に変更。顔・肩・椅子の側面と、斜めに走る盤の辺を見せる。盤への視線、低いカメラ、膝に抱える三度笠を維持。組み込み image_gen でv3を編集。旧版保持、採用未決定。

v4編集プロンプト：

Edit reference into a distinctly OBLIQUE SIDELINE PHOTOGRAPH, changing camera viewpoint in 3D. Photographer has moved FAR to the SIDE of the playing table, approximately 45 degrees around the seated character from the previous frontal viewpoint, outside both players' seating axis. NOT an opponent-seat POV. Show Sukonbushi in strong THREE-QUARTER VIEW: visible side plane of square kombu head, one cheek closer and other receding, asymmetrical shoulders, chair side visible. His body and chair remain squarely facing the board and absent opponent, NOT turned toward photographer. Wooden grid board crosses foreground DIAGONALLY, nearest CORNER pointing toward camera, two edges receding in different directions; no horizontal symmetrical board front edge. Board occupies lower quarter to third and its top surface is visible. Camera is low near tabletop, slightly looking up at face, with level verticals (NOT a tilted/rotated photo). Head and pupils track down toward the center of the board, away from camera; alert fierce determination, slight head inclination only, not dejected. Keep exact same character identity, square folded powdered vinegared kombu head, paper emoji eyes and angled eyebrows, indigo washi paper samurai kimono cream wave sleeves, beige hakama, both hands cradling removed straw sandogasa in lap. Same warm Japanese room/window illumination, photoreal handcrafted miniature textures, chair seating. Re-render perspective coherently: clearly lateral three-quarter character and diagonal board. Vertical 5:7, entire head within margin. No other visible characters, no text.

`portrait-seated-photo-v3.png`：盤面を画面下部に広く表示し、頭のうつむきを戻して盤中央に視線を合わせる修正。ユーザー指摘：v2は盤と目線が合わず落ち込んで見える。組み込み image_gen でv2を編集。旧版は保持。

v3編集プロンプト：

Edit the supplied Sukonbushi seated photographic portrait to FIX BOARD VISIBILITY AND EYELINE together. Recompose slightly wider: the wooden tabletop and clearly readable top surface of a grid-lined wooden game board must occupy the LOWER QUARTER to LOWER THIRD of the image, not a thin blurred sliver. Board is directly in front of his torso at normal seated playing height, between him and the viewer. Its central playing area is a clear visible target for his gaze. Camera remains diagonally opposite at low table-edge height, looking slightly upward at the character, but enough above board surface to see its grid receding in perspective. Keep board moderately in focus so its surface is evident. Raise his head from the overly bowed reference: upright confident seated posture, only a SMALL forward head inclination of about 8 degrees. Both pupils naturally aim forward-and-down at the CENTER OF THE VISIBLE BOARD, farther out from his body, NOT straight down at his lap or straw hat. Fierce competitive concentrated emoji face, boldly angled eyebrows, firm slightly downturned mouth, alert and determined, not sad or dejected. The gaze line from eyes must intersect the board's visible central area. Keep entire square layered powdered kombu head, indigo cut-paper kimono with cream wave sleeve pattern, beige hakama, chair, both hands holding his removed straw sandogasa low against lap; table may partially occlude lower hat but not face. Same warm window illumination and realistic handcrafted miniature macro-photo materials. Vertical 5:7, all of head in frame with margin. ONE character, no text, no added people. Main changes: show substantial board surface, lift head, align gaze precisely to that surface.

`portrait-seated-photo-v2.png`：ユーザーの指定で、頭を前に傾け、瞳を下へ向けて盤を見下ろす姿に調整。v1も保存。組み込み image_gen による編集。

v2編集プロンプト：

Edit this seated photographic Sukonbushi portrait. Change ONLY the head inclination and gaze: he is intently looking DOWN at the game board in the bottom foreground, studying the position, not looking at the camera or opponent. Tilt the entire square kombu head forward/down about 20 degrees, with slight forward neck lean; angle the face plane downward toward the board and place both dark pupils clearly in the lower part of the cream emoji eyes, converging naturally on the board below. Make the downward attention unmistakable while keeping his fierce determined angry eyebrows and downturned mouth, readable face. Preserve the low diagonal-front camera looking upward, seated chair pose, exact character identity and square layered powdered kombu head, paper samurai kimono, lap-held straw sandogasa, both hands, framing, warm window light, photographic handcrafted material realism, blurred wooden board along bottom and room. Do not move the camera above him. No text. Vertical 5:7. Preserve everything else.

`portrait-seated-photo-v1.png`：椅子に座り、向かいの対局者側の斜め下から見上げた写真風の案。A案の対局者画像を参照し、組み込み image_gen で生成。従来の画像・全イメージボードは保存。サイト組み込み・採用は未実施。

生成プロンプト：

Use case: stylized-concept / photographic character portrait. Create a vertical 5:7 image of the SAME Sukonbushi character from the reference, now SEATED ON A CHAIR at a board-game table facing his opponent across the table. Camera is in the opponent-side diagonal front position, slightly off-center, LOW below the character's eye level looking UP, a photographer crouching diagonally opposite the seated player. Show enough chair back and seat context to make sitting unmistakable. One character visible; the opponent is the viewer outside frame. Low table edge and a small softly out-of-focus sliver of wooden game board in bottom foreground, do not obscure face. Reimagine this paper-doll character as a tangible handcrafted miniature photographed in a real warmly lit room: realistic macro photography, physical layered washi paper kimono with indigo and cream wave sleeves, beige paper hakama, actual folded dark olive-brown vinegared kombu square head with curled seaweed strips and powdery white surface, flat cut-paper emoji face with fierce angled eyebrows, cream eyes and downturned mouth. Keep cute chunky proportions and exact recognizable concept A identity, not a human samurai. His expression is fiercely determined to win, looking toward the opposing seat near camera. Bare head, no hat worn. Both hands cradle his conical woven straw sandogasa in his lap, visible below chest. Warm window side/back light, soft realistic shadows, shallow depth of field, subtle lens perspective from below, face clearly exposed and readable, softly blurred room background. Photographic material realism, NOT watercolor illustration, NOT drawing, not a concept board. No text, no labels, no extra people or faces. Frame entire head with margins, upper body and lap with hat, suitable as a small match-player portrait.

ユーザー指定の設定：紙人形のような武士姿。頭は酢昆布、目と口は絵文字風。絶対に勝とうとするいかつい表情。対局時のマナーとして三度笠を被らず手に抱える。「ランダムムーブに n 手詰めが付いただけ」の設定全般を表すキャラクター。

A案をユーザーが選択し、対局者画像の制作に使用。B・C案も保存。サイトへの組み込みは未実施。

## 対局者画像 v1

- portrait-v1.png：A案参照の原画（1060×1484）。
- portrait-480x672-v1.png：素材サイズ。
- portrait-120x168-v1.png：表示サイズ確認用。

組み込み image_gen で生成。プロンプト：

Create a SINGLE original board-game player portrait of 酢昆ぶし (Sukonbushi), faithfully using the provided concept A sheet as the character identity reference. Vertical 5:7 composition, intended for a 480x672 asset displayed at 120x168 pixels. ONE character only, centered, nearly frontal slight three-quarter view, show entire square head and upper body down through the held straw hat, ample margins around the head. Head itself is square folded dark olive-brown vinegared kombu seaweed, layered curled kombu edges and white vinegar powder exactly like concept A. Thick sharply angled dark eyebrows, simple cream emoji eyes with dark pupils, fierce downturned cream emoji mouth, determined to win but endearing. Flat layered paper-doll indigo samurai kimono with cream wave patterns on sleeves, beige hakama partly visible. Bare kombu head, NO HAT ON HEAD. Both hands cradle the broad conical woven straw sandogasa against torso, clearly visible below the face. Warm cream opaque background, watercolor and textured cut-paper illustration matching reference. Clear readable silhouette and facial expression at tiny size. No lettering, no labels, no panels, no swatches, no additional faces or characters, no board, no weapons. Preserve concept A design; this is a portrait asset, not a concept sheet.

- concept-a-v1.png：四角い昆布の頭、紺の着物、ベージュの袴。
- concept-b-v1.png：縦長に立ち上がる昆布、赤茶の着物、墨色の袴。
- concept-c-v1.png：横に広がる昆布、生成りの着物、深緑の袴。

生成方法：組み込み image_gen。以下の共通プロンプトに各案の指定を追加。

## 共通プロンプト

Use case: stylized-concept. Create an original character design IMAGE BOARD for Warabenture, a Japanese board-game character named 酢昆ぶし (vinegared kombu samurai). Warm cream paper background, charming hand-painted watercolor and cut-paper paper-doll Japanese illustration. The character wears a flat layered PAPER DOLL samurai kimono/hakama, not realistic armor. The HEAD ITSELF is edible dark olive-brown vinegared KOMBU seaweed, with visibly protruding curled flat kombu strips and slight white vinegar powder; not a human head with seaweed hair. Simple bold emoji eyes and mouth, sharply angled angry eyebrows, fierce stubborn expression absolutely determined to win. He is a beginner random-move engine with an n-move mate detector, so earnest and intimidating but endearingly simple, not a master tactician. He must NOT wear any hat: bare kombu head. He holds a traditional broad conical woven straw SANDOGASA hat against his torso with his hands, because hats are removed for board-game matches. Make the held hat unmistakable. No weapons needed. Board layout: one large full-body three-quarter standing character, two smaller consistent alternate views, three expressive face studies, small material swatches. Clear spacious polished concept sheet; no game-specific pieces, no other characters, no text except a small Latin concept letter. All drawings on the board must be the same design. 

## 各案の追加プロンプト

A: Compact square folded-kombu head, short thick layered seaweed tufts, sturdy short paper-doll silhouette, dark indigo kimono and muted beige hakama. Fierce downturned emoji mouth. Label A.

B: Tall narrow upright head formed from long vertical ruffled ribbons of kombu, swept upward pointed kombu silhouette, slim upright folded-paper samurai body, muted rust-brown kimono and charcoal hakama. Intense narrowed emoji eyes and clenched zigzag emoji mouth. Holds the removed sandogasa under one arm against chest, other hand steadying it. Label B.

C: Broad low head formed from overlapping wavy kombu strips with ends flaring sideways, compact squat body with wide sleeves, pale warm gray paper kimono and deep moss-green hakama, dark simple sash. Bold > < style intense angled emoji eyes with tiny pupils, firmly clenched horizontal mouth, fierce determined expression. Strong planted stance, cradles the removed sandogasa horizontally in both arms at waist. Distinctive broad silhouette, layered cut-paper edges. Label C.
