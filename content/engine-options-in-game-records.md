# 棋譜に思考エンジンの設定を記録する

対局者名は棋譜の既存の名前欄に記録する。対局時に確認できた公開用のエンジンオプションを、両対局者それぞれに付記する。エンジンが返した実効値が得られる場合はそれを用いる。設定が分からない場合は省略し、現在の既定値から過去の設定を推測しない。

エンジン本体の履歴、実行ファイルへのパスや認証情報などは原本の記録で管理し、公開する棋譜の備考にはゲームの思考に関係する公開用の設定だけを記録する。

## 囲碁・連珠（SGF）

SGF FF[4] の対局情報 `GC`（対局全体のコメント）に、次のように記録する。既存のコメントがあれば改行して追記できる。

```sgf
(;FF[4]GM[4]SZ[15]GC[EngineOptions v1 black: DoubleThreat=true; PreemptiveDefense=false
EngineOptions v1 white: DoubleThreat=false; PreemptiveDefense=true];B[hh])
```

仕様は [SGF Properties](https://www.red-bean.com/sgf/properties.html#GC) を参照。

## 将棋（CSA）

CSA V3.0 では棋譜情報の `$NOTE` を使用する。複数行の区切りは `\n` とする。

```csa
V3.0
$NOTE:EngineOptions v1 sente: ScoreQuietFourfoldRepetition=true\nEngineOptions v1 gote: ScoreQuietFourfoldRepetition=false
PI
+
```

従来のV2.2で保存する場合は、アポストロフィーから始まるコメント行を使用できる。

```csa
V2.2
' EngineOptions v1 sente: ScoreQuietFourfoldRepetition=true
' EngineOptions v1 gote: ScoreQuietFourfoldRepetition=false
PI
+
```

仕様は [CSA標準棋譜ファイル形式 V3.0](https://www.computer-shogi.org/protocol/record_v3.html) を参照。

## チェス（PGN）

追加タグ `WhiteEngineOptions`、`BlackEngineOptions` をワラベンチャー用の書式として使用できる。

```pgn
[BlackEngineOptions "MaxDepth=2; CaptureQuiescence=true; ScoreFivefoldRepetition=true"]
[WhiteEngineOptions "MaxDepth=8; CaptureQuiescence=false"]
```

棋譜冒頭の `{ ... }` コメント内の `EngineOptions v1 white: ...`、`EngineOptions v1 black: ...` も読み取る。仕様は [PGN Specification](https://www.saremba.de/chessgml/standards/pgn/pgn-complete.htm) を参照。

## DATA板への表示

`scripts/player-tactics.mjs` で棋譜の備考から設定を読み取り、記事に明記された対局者別の作戦設定とあわせてDATA板の付加情報に表示する。対応する作戦ノートがある真偽値のオプションは、その作戦のオン・オフを示すリンクにする。この書式はワラベンチャーが追加した取り決めであり、SGF・CSA・PGNがエンジンオプション専用の標準項目を定義しているわけではない。
