# 囲碁ベース応援欄の挿絵

公開ファイル：`docs/go/assets/go-stones-cheering.png`

生成方法：組み込み image_gen。背景透過。囲碁ベースの公式ロゴやキャラクターではなく、ワラベンチャーの応援欄用のオリジナル挿絵。

生成プロンプト：

> Create a small delightful editorial mascot illustration for a Japanese Go (baduk) hobby website's friendly support callout. Two original cute anthropomorphic Go stones, one glossy charcoal black and one ivory white, tiny dot eyes, smiling faces, tiny arms, cheering together with one small forest-green pennant and one tiny apricot heart. Warm hand-drawn gouache and soft colored pencil feel, clean readable silhouette, friendly understated Japanese stationery illustration. Compact horizontal composition, fully transparent background, ample transparent margins. No text, no letters, no logos, no resemblance to an existing mascot, no sponsorship claims. Suitable beside two lines of Japanese text at 110px wide, avoid fine detail.

表示設定は `docs/go/article-links.js` の `articleSupport` に集約。
`enabled: false` で、囲碁記事の応援文・リンク・画像を一括で非表示にする。
画像だけ消す場合は `image: ''` にする。
囲碁側から再取り込みするため、変更時は元の `docs/ref/article-links.js` にも反映する。
