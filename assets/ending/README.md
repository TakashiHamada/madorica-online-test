# クリア画面と隠しの後日談の挿絵

「みんなで探せ！マドリカ不動産の出口」（madorica-moa）のチュートリアルの絵を、1280×720 の WebP に縮めたものです。元の絵は madorica-moa の `Assets/Images/Instruction` にあります。key-visual.webp だけは、同作のキービジュアル（1920×1080 の JPEG）を同じ大きさに縮めたものです。

どこに出すかと代替テキストは `content.js` の `game.ending` と `game.afterStory`、大きさや余白は `ending.css` の `.ending-picture` で決めています。同じファイル名で上書きすると差し替わります。縦横比を変えるときは `ending.js` の `storyPicture` の `width` と `height` も直してください。

| ファイル | 元の絵 | 出す場所 |
| --- | --- | --- |
| overtime.webp | Instruction_01_02 | クリア画面の結び。残業に頭を抱える社員 |
| friends.webp | Instruction_01_01 | （いまは未使用）同窓会に1人だけ来ないと気づく友人たち |
| floorplan-talk.webp | Instruction_04_01 | （いまは未使用）言葉で伝えて間取り図を組み立てる |
| escape-magic.webp | Instruction_01_03 | （いまは未使用）脱出魔法で救い出す |
| key-visual.webp | madorica-mmoa_key-visual_jp | Switch 2版の案内。ストアのボタンの下に出すキービジュアル |
| exit-route.webp | Instruction_03_03_EscapeRoute | 隠しの後日談。同期がトイレから出口までの道を思い描く |
