# 会社案内の仮画像

同じファイル名・形式で上書きすると反映されます。別の画像形式を使う場合は `company.js` 冒頭の `company.images` でパスを変更してください。画像の内容が変わる場合は同ファイルの代替テキストも更新してください。

| ファイル | 用途 | 差し替えの目安 |
| --- | --- | --- |
| city.webp | 本社のある街 | 横3対縦1。左の約4割に白い見出しが重なります。 |
| president.webp | 社長近影 | 正方形。表示幅は `company.css` の `--portrait-size` で調整できます。 |
| mark.svg | 社章 | 横76対縦60の透過画像。社名は別に表示します。 |

## 内蔵画像生成ツールに渡したプロンプト

### city.webp

添付の三栖田市の地図を参照画像として使用。

Use case: photorealistic-natural
1998年頃の日本の不動産会社が都市開発の実績を紹介する企業案内に使う、横縦比3:1の超横長パノラマ航空写真を1枚。写真だけを全面に。添付地図は架空の日本の地方港湾都市・三栖田市の地理関係だけの資料。地図を西北の西山自然公園の丘の上空から南東の海へ向かって見下ろす、実在感あふれる斜めの空撮に変換する。
左は水平線と穏やかな青い湾、中央に埠頭、右には駅と活気のある市街地。画面の中央から右にかけて、奥の湾へ注ぐ幅広い青い三栖川を印象的に見せる。右手の街の中の三栖田駅から、川を低い複線の鉄道橋でまっすぐ渡り、対岸の港の倉庫街へ伸びる線路。小さな通勤電車。少し間隔を空けて平行に架かる道路橋。河口の向こう岸は四角く海に突き出したコンクリートの岸壁、低い倉庫、港のクレーン、停泊する小さな貨物船。手前の川沿いは再開発が完成したばかりの港南地区。緑の並木の遊歩道、明るいアイボリーの中層集合住宅と市場、周囲の瓦屋根の住宅や駅前の商業ビルが自然に混ざる。右手の駅近くに赤い屋根の時計塔を頂く上品な石張りの本社ビルを一棟、街の目印としてさりげなく。遠景には淡く霞む岬。
構図は横に広く、左の約4割は後から白い見出しを重ねるため青空と海が広がる静かな空間。街と橋、港の細部を中央〜右の中段に集める。初夏の晴れた午前、青空に少しの白い雲、陽を浴びる外壁と深い緑、水面の細かい波紋。明るく希望を感じる、当時のプロの航空写真家による中判リバーサルフィルムの精細なスキャン。自然な発色、わずかな粒状感と大気遠近、現実の日本らしい建物の密度とスケール。文字、地図記号、ピン、ロゴ、枠、透かし、UIは一切入れない。イラスト、CGパース、ジオラマ、過度なHDR、未来都市、魔法演出は避ける。

### president.webp

Use case: illustration-story. Asset type: square cropped official head and shoulders portrait of a fictional enigmatic adult female CEO of a magical real estate empire. Original detailed 1990s Japanese PC-98 adventure game pixel art, elegant vintage anime, distinct visible small square pixels, subtle dithering, limited palette. Straight-on, beautiful mature woman with long wavy ink-black plum hair, small gold drop earrings, formal wine red tailored jacket and cream high collar with an oval ruby brooch. The broad brim of her elegant dark plum witch hat casts a deep dark shadow that entirely conceals both eyes, leaving her pale lower face and faint knowing closed-lip smile in the light. Confident, refined, benevolent yet eerie. Behind her a bright blue sky seen through a high-rise office window with vertical frames and beige curtains. Balanced tightly framed bust with big face centered, cropped top of hat, shoulders at base. Square 1:1 full bleed illustration, no letters, no frame no text.
