# 魔法を使ったときの画像

Unity 版（`madorica-moa`）の魔法成功演出で使っている画像を WebP にしたものです。同じファイル名・形式で上書きすると反映されます。表示の大きさ・回転の速さは `spell-cast.css`、表示する時間は `content.js` の `game.spellCastIntro` で調整できます。

| ファイル | 元の画像（madorica-moa） | Unity 版での使い方 | この Web 版での使い方 |
| --- | --- | --- | --- |
| circle.webp | Assets/Textures/Game/MagicCircle/circle.png | 魔法陣。1920×1080 基準の画面中央に 3200px 四方で置き、毎秒20°で時計回りに回す（`MagicCircle.cs`） | 同じ。画面より大きいので、輪が画面の周囲を回って見える |
| frame.webp | Assets/Images/FullScreenFrame.png | 脱出魔法の画面枠。魔法陣と同時に画面いっぱいに出す（`CommandSystem.prefab` の TasucaleFrame） | 同じ。画面の縦横に合わせて引き伸ばす |

circle.webp は白一色の線を透明度で描いた画像なので、色は白にそろえ、透明度だけ少し圧縮しています（元の PNG は 1.5MB）。
