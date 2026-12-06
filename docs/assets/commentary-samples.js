export const samples = {
  shogi: {
    record: `V2.2
N+GA将!!!!!!!!
N-きふわらべ
PI
+
+2726FU
-8384FU
+2625FU
-4344FU
+2524FU
-2324FU
+2824HI
-3334FU
+2428HI
-2233KA
+2821RY
`,
    notes: `# ２筋の歩交換

先手の２筋の歩が盤から消えると、飛車が前に出られる。まずは２四で何が起きたか見てみよう。

## <span data-replay-at="game:5"><a href="#replay-board" data-replay-ply="5">5手目</a>に歩をぶつけ、</span><span data-replay-at="game:7" data-replay-keyframe="7"><a href="#replay-board" data-replay-ply="7">7手目</a>に飛車が出る</span>

<span data-replay-at="game:5" data-replay-file="2" data-replay-rank="4"><a href="#replay-board" data-replay-ply="5">5手目</a>に先手が２四へ歩を進めた。</span><span data-replay-at="game:6" data-replay-file="2" data-replay-rank="4"><a href="#replay-board" data-replay-ply="6">6手目</a>に後手の歩が２三から２四へ進み、その歩を取った。</span><span data-replay-at="game:7" data-replay-file="2" data-replay-rank="4"><a href="#replay-board" data-replay-ply="7">7手目</a>に先手が飛車で取り返し、双方の駒台に歩が１枚ずつ載った。</span>

## <span data-replay-at="game:9"><a href="#replay-board" data-replay-ply="9">9手目</a>に飛車を引き、</span><span data-replay-at="game:11" data-replay-keyframe="11"><a href="#replay-board" data-replay-ply="11">11手目</a>に２一で成る</span>

<span data-replay-at="game:9" data-replay-file="2" data-replay-rank="8"><a href="#replay-board" data-replay-ply="9">9手目</a>に先手は飛車を２八へ戻した。</span><span data-replay-at="game:10" data-replay-file="2" data-replay-rank="2"><a href="#replay-board" data-replay-ply="10">10手目</a>に後手が角を３三へ動かすと、角がいた２二が空く。２八から２一までの途中に駒がなくなった。</span><span data-replay-at="game:11" data-replay-file="2" data-replay-rank="1"><a href="#replay-board" data-replay-ply="11">11手目</a>に飛車は２一まで進んで桂を取り、竜になった。</span>
`,
  },
  go: {
    record: '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[黒]PW[白];B[cd];W[dd];B[de];W[gd];B[dc];W[fe];B[cc];W[];B[ed])',
    notes: `# 石を囲んで取る

石の上下左右にある空いた交点を**呼吸点**と呼ぶ。この例では、黒がD6の白石の呼吸点を順に詰めていく。

## <span data-replay-at="game:2"><a href="#replay-board" data-replay-ply="2">2手目</a>に白がD6へ、</span><span data-replay-at="game:5" data-replay-keyframe="5"><a href="#replay-board" data-replay-ply="5">5手目</a>で呼吸点はあと１つ</span>

<span data-replay-at="game:2" data-replay-file="D" data-replay-rank="6"><a href="#replay-board" data-replay-ply="2">2手目</a>でD6に置いた白石には、D5・D7・E6の３つの呼吸点がある。左のC6にはすでに黒石がある。</span><span data-replay-at="game:3" data-replay-file="D" data-replay-rank="5"><a href="#replay-board" data-replay-ply="3">3手目</a>に黒がD5へ打ち、呼吸点が２つになった。</span><span data-replay-at="game:5" data-replay-file="D" data-replay-rank="6"><a href="#replay-board" data-replay-ply="5">5手目</a>に黒がD7もふさぐと、D6の白石の呼吸点は右のE6だけになる。</span>

## <span data-replay-at="game:8"><a href="#replay-board" data-replay-ply="8">8手目</a>は白がパス、</span><span data-replay-at="game:9" data-replay-keyframe="9"><a href="#replay-board" data-replay-ply="9">9手目</a>で黒が１子取る</span>

<span data-replay-at="game:8" data-replay-file="E" data-replay-rank="6"><a href="#replay-board" data-replay-ply="8">8手目</a>は白がパスしたので、E6は空いたままだ。</span><span data-replay-at="game:9" data-replay-file="D" data-replay-rank="6"><a href="#replay-board" data-replay-ply="9">9手目</a>に黒がE6へ打ち、最後の呼吸点をふさいだ。狙っていたD6の白石が盤から消える。</span>
`,
  },
};
