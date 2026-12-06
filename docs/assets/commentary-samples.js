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

## <span data-replay-at="game:7">歩交換の結果から見る</span>

<span data-replay-at="game:7"><a href="#replay-board" data-replay-ply="7">7手目</a>で先手が飛車で歩を取り返し、双方の持ち駒に歩が１枚入った。</span>その前を振り返ると、<span data-replay-at="game:5"><a href="#replay-board" data-replay-ply="5">5手目</a>に先手が２四へ歩を進め、</span><span data-replay-at="game:6"><a href="#replay-board" data-replay-ply="6">6手目</a>に後手がその歩を取っている。</span>

## <span data-replay-at="game:11">飛車で桂を取って成る</span>

<span data-replay-at="game:11">後手が角を３三に移した後、先手は<a href="#replay-board" data-replay-ply="11">11手目</a>に飛車で２一の桂を取り、竜を作った。</span>
`,
  },
  go: {
    record: '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[黒]PW[白];B[cd];W[dd];B[de];W[gd];B[dc];W[fe];B[cc];W[];B[ed])',
    notes: `# 石を囲んで取る

## <span data-replay-at="game:5">白の呼吸点を数える</span>

<span data-replay-at="game:5" data-replay-file="D" data-replay-rank="6"><a href="#replay-board" data-replay-ply="5">5手目</a>のあと、囲まれかけているD6の白石を見てみよう。</span><span data-replay-at="game:2">この白石は<a href="#replay-board" data-replay-ply="2">2手目</a>に置かれた石だ。</span>

## <span data-replay-at="game:9">最後の呼吸点を詰める</span>

<span data-replay-at="game:9"><a href="#replay-board" data-replay-ply="9">9手目</a>のE6で、黒がD6の白石を取った。</span>
`,
  },
};
