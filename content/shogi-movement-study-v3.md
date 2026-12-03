# 移動方向付きアイコンの検討

組み込み image_gen によるイメージボード。サイトの実装は変更しない。
点は一マス、棒は走る方向。桂の斜め棒は二段先・左右一筋への跳躍を表す例外としてJUMPの凡例を付けた。
利用者の「金、と、香、圭、全」の香は、文脈上、成香の杏と解釈。後手は駒と移動印を一緒に180度回転する。
初稿の成銀で真上の点が欠けていたため、追加修正を依頼。採用時には生成画像をルールの正解データとして使わず、移動データから正確に描画する。

生成プロンプト：

> Create a polished landscape SHOGI movement-icon concept board, warm cream background, flat clean editorial vector-like graphics, thick precise lines. Title 'SHOGI / MOVEMENT AT A GLANCE'. Exactly 12 large tiles arranged 4 columns by 3 rows. Each tile a light wood pentagonal shogi piece pointing UP. Small simple central icon, plenty of clear space around it INSIDE the wooden face for movement markers. English captions BELOW each piece. All markers relative to the upright piece. Compass positions must be exact.
> Legend footer: 'DOT = one square' with round dot; 'BAR = sliding direction' with line; 'KNIGHT = jump two forward, one sideways' with small knight leap sketch. No Japanese characters, no watermarks, no UI.
> Central icon language: Pawn chess pawn, Lance spear, Knight chess horse-head, Silver narrow warrior helmet, Gold broad horned warrior helmet, King chess king, Rook castle, Bishop mitre. Dark navy for normal icons. Promoted minor icons use LARGE navy/gold Gold helmet and a tiny VERMILION original icon. Promoted Bishop is VERMILION bishop with navy plus over its head. Promoted Rook is VERMILION rook with navy multiplication cross over its head. Movement markers dark teal, distinct from promotion plus/cross; promotion marks immediately above icon, movement marks at perimeter. Simple limited palette ivory, gold wood, navy, teal, vermilion.
> Tiles in this EXACT order:
> Row1: Pawn, Lance, Knight, Silver.
> Pawn: exactly ONE round DOT at N (top). No other markers.
> Lance: exactly ONE vertical BAR at N. No other markers.
> Knight: exactly TWO diagonal short BARS at NW and NE. These represent KNIGHT JUMPS, not diagonal sliding. Show a tiny 'JUMP' caption inside the tile base to disambiguate.
> Silver: exactly FIVE round DOTS at NW,N,NE,SE,SW. NONE at E,S,W.
> Row2: Gold, Promoted Pawn, Promoted Lance, Promoted Knight.
> All FOUR have exactly SIX round DOTS at NW,N,NE,E,S,W. NO dots at SW or SE. Distinguish by central icon: Gold is large broad helmet alone; promoted Pawn large Gold helmet with tiny red pawn lower-center; promoted Lance large Gold helmet with tiny red spear lower-center; promoted Knight large Gold helmet with tiny red horse-head lower-center. Markers remain outside central icon clear of tiny badge.
> Row3: King, Rook, Bishop, Promoted Silver.
> King: exactly EIGHT round DOTS at N,NE,E,SE,S,SW,W,NW.
> Rook: exactly FOUR BARS: vertical at N and S, horizontal at E and W. No dots.
> Bishop: exactly FOUR diagonal BARS at NW,NE,SE,SW. No dots.
> Promoted Silver: large Gold helmet with tiny red pointed silver helmet at lower-center; exactly SIX round DOTS NW,N,NE,E,S,W, none SW/SE.
> Under this grid add TWO clearly visible equally large special tiles side by side, captions 'Promoted Rook' and 'Promoted Bishop'. They must be as readable as the grid, not tiny footer icons:
> Promoted Rook: RED rook with small navy × immediately on its head. FOUR sliding BARS N,S vertical E,W horizontal; FOUR round DOTS at NW,NE,SE,SW.
> Promoted Bishop: RED bishop with small navy + immediately on its head. FOUR diagonal sliding BARS NW,NE,SE,SW; FOUR round DOTS at N,E,S,W.
> This produces 14 piece types total: 12 grid plus 2 specials. Do not omit any. Do not invent additional dots. Keep central icons small enough so every directional marker is cleanly visible. Consistent graphic language with existing friendly shogi icon exploration. This is conceptual artwork, not a rules-certified move diagram.

修正プロンプト：成銀の外周の真上に青緑の丸点を一つ追加。他の絵と配置は維持。
