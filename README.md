# warabenture
ワラベンチャー公式ホームページ。HTML・CSS・JavaScript の静的サイトです。

## ローカルで見る

Node.js 22 以降を用意し、このディレクトリーで実行します。追加パッケージのインストールは不要です。

```powershell
npm run dev
```

ブラウザーで http://localhost:8000/ を開きます。終了は Ctrl+C。
ポートを変える場合は `$env:PORT=8001` を設定してから起動します。

## 囲碁記事の取り込み

```powershell
npm run import:go
npm run check
```

既定の入力は隣の `../KifuwarabeGoPolypropylene/docs/ref`。
別の入力は `npm run import:go -- "絶対パス"` で指定します。
元プロジェクトは変更せず、本文・盤面・関連ファイルを `docs/go/` にコピーし、内部リンクを書き換えます。
取り込み済みの内容はコミット対象なので、このリポジトリーだけでも表示できます。

公開対象は `docs/` のみ。`docs-internal/`、`content/`、秘密鍵などは公開しません。
VPS 公開済み。通常更新は `npm run publish:due` で、前回成功から1時間以上かつ変更がある場合だけ公開します。
`publish:check` は確認のみです。接続設定は `content/vps.example.json` を `.deploy/vps.json` にコピーし、実環境の値を設定します。
利用者が個別に依頼したサイト修正をすぐ公開する場合だけ `npm run publish:now` を使います。定期の記事公開では使いません。
`.deploy/` は Git の対象外です。SSH 鍵は OS の ssh-agent で管理し、鍵や認証情報をリポジトリーに置きません。

## 固定 URL

将棋メープルの記事の原本は隣の `KifuwarabeShogiMaple/docs/ref/` で育てます。
`npm run import:shogi` で `docs/shogi/` に取り込み、`npm run check` 後に既存の公開処理を使います。
運用方針はメープル側の `ARTICLE_WORKFLOW.md`。取り込みはサイト側の直接編集を検出して停止し、古いページを自動削除しません。
将棋の入口は `/shogi/`、戦訓は `/shogi/lessons/番号/`、戦術は `/shogi/tactics/番号/`、実戦一覧は `/shogi/game-analysis/` です。

- ポータル：`/`
- 囲碁研究：`/go/`
- 自戦解説一覧：`/go/game-analysis/`
- 自戦解説：`/go/game-analysis/YYYYMMDD-HHmm-black-vs-white/`（対局日時は日本時間、黒・白の順）
- 戦訓：`/go/lessons/番号/`
- 戦術：`/go/tactics/番号/`

`content/go-permalinks.json` に元記事と公開先の対応を保存します。
記事の題名や本文を直しても公開 URL を変えないでください。
元記事の名前が変わった場合は、対応表に新しい元パスと同じ公開先を登録してから取り込みます。
同じ分・同じ対局者で URL が衝突した場合、取り込みを中止します。秒や固定の枝番を付けて対応表に登録してください。
再取り込み時に古い公開ページを自動削除しません。

旧階層には転送用 HTML を残しています。VPS 公開時は Nginx の 301 転送への置き換えも可能です。
canonical は `https://warabenture.com/` を使用します。

## 公開リポジトリーと大きなファイル

開発チャットは機密情報を確認・必要に応じて伏せたものだけを共有します。
接続設定、作業用アーカイブ、その他の内部運用メモはコミットしません。
Git LFS の対象形式は `.gitattributes` で管理します。新しい大容量ファイル（目安10MiB以上）は追加前にサイズを確認し、必要ならパス単位でもLFS対象にします。
LFSを含むcloneでは `git lfs install` と `git lfs pull` を実行してください。

## 囲碁ベースの応援欄

囲碁記事の応援文・リンク・挿絵は `docs/go/article-links.js` の `articleSupport` で一括管理します。
`enabled: false` にすると全記事から欄ごと非表示にできます。`image: ''` なら挿絵だけ非表示です。
このファイルはサイト側で管理し、囲碁記事の再取り込みでも上書きしません。設定の変更はこの１か所だけで済みます。
挿絵の生成方法・プロンプトは [制作メモ](content/illustration-notes.md) に記録しています。

## 新規作成の履歴

トップページに最新5件、`/news/` に最近30件までの新規ページのヘッドラインを表示します。
`npm run build:news` で更新でき、記事の取り込みと公開処理でも自動実行します。
日時は新しいURLのページを初めて記録した時刻（日本時間で表示）です。更新だけでは追加・日時変更しません。
導入前の公開済みページは基準として登録し、過去の作成日時を推測して載せません。
転送ページは除外します。本文を伴う履歴は30件だけ保持し、重複防止用に既知のURL一覧を別途保持します。

- 履歴：`content/creation-history.json`
- 重複防止用のURL一覧：`content/creation-history-state.json`
- 公開用データ：`docs/news/recent.json`

過去のページが再び新着に出ないよう、URL一覧は消さずに管理してください。
表示件数・更新判定の検証は `npm run check:news` で実行できます。
