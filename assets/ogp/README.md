# SNSで共有したときに出る画像

1280×720 の JPEG です。WebP は表示できないSNSがあるため使いません。どのページがどの画像を出すかは、各ページの `og:image` で決めています。

| ファイル | 元の絵 | 出すページ |
| --- | --- | --- |
| key-visual.jpg | madorica-mmoa_key-visual_jp のロゴの下に「Web採用試験」の赤い札を足したもの | ゲームのトップページ（`index.html`） |
| joined.jpg | Instruction_01_02 | クリア画面からの投稿（`share/joined.html`） |
| after-story.jpg | Instruction_03_03_EscapeRoute | 隠しの後日談からの投稿（`share/after-story.html`） |

SNSは画像をURLごとに覚えます。差し替えたら、`og:image` の末尾に `?v=2` のように付けて番号を上げてください。
