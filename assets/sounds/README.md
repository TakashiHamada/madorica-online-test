# 効果音と曲

Unity 版（`madorica-moa` の `Assets/Sounds`）の wav を mp3 にしたものです。どの場面で鳴らすかと音量は `sound-settings.js` の `soundSettings`（`sounds` と `spellChangeSounds`）で変えられます。音量は 0 で鳴らず、1 が最大です。鳴らしたくない場面は `file` を `null` にしてください。

| ファイル | 元の音源（Assets/Sounds/） | Unity 版での使いどころ | この Web 版で鳴らす場面 |
| --- | --- | --- | --- |
| magic_cast.mp3 | SE/Command/command_success.wav | 魔法コマンド成功（魔法陣が出る） | 魔法を使う（スタートメニュー） |
| door_unlock.mp3 | SE/Desk/鍵ドア開け.wav | 扉の鍵を開ける | カギアケールで錠前が変わる |
| command_repeat.mp3 | SE/Command/command_repeat.wav | 鏡のリングをひねって魔法が効いた | トビダースで間取り図を拡大・縮小できるようになる |
| view_change.mp3 | SE/Stage/必殺見え方変化2.wav | タスケールで脱出したときの見え方の変化 | タスケーテで案内役を呼ぶ、クリア画面から隠しの後日談へ進む |
| ui_ok.mp3 | SE/UI/se_OK_madorika_1_short.wav | 決定 | 魔法を覚える、筆記の合格（実技へ）、実技の次の問へ進む、電話に応答する、タスクバーの音量のつまみを離す |
| ui_cursor_move.mp3 | SE/UI/se_カーソル移動音3.wav | カーソル移動 | 筆記の選択肢を選ぶ、スタートメニューの開閉 |
| ui_cancel.mp3 | SE/UI/se_キャンセル音3.wav | キャンセル | ダイアログを閉じる、実技の「全部戻す」 |
| ui_blocked.mp3 | SE/UI/se_できない音1.wav | それ以上動かせない | 実技で置けない場所にパーツを落とす |
| command_input.mp3 | SE/Command/command_input.wav | 魔法コマンドを1文字入力 | メッセージを送る |
| command_erase.mp3 | SE/Command/command_erase.wav | 魔法コマンドを1文字消す | 実技でパーツをトレイに戻す |
| command_failure.mp3 | SE/Command/command_failure.wav | 魔法コマンド失敗 | （今は鳴らす場面なし。不合格は筆記・実技とも game_over_laugh.mp3） |
| paper2.mp3 | SE/Desk/paper2.wav | 間取り図・ポーズ・ルールブックを開く | ヒントの開閉、実技の「解答する」 |
| paper3.mp3 | SE/Desk/paper3.wav | ストーリーを送る、ご褒美の写真を置く | メッセージを受け取る、実技でパーツを置く |
| game_over_laugh.mp3 | SE/Stage/ボス接近笑い声.wav | ゲームオーバー | 筆記・実技の不合格（不合格の共通の音） |
| stage_clear.mp3 | SE/Stage/se_ステージクリアー2.wav | ステージクリア | 採用が決まる |
| bgm_ending.mp3 | Bgm/Madorika3_30sec.wav | 30秒版の曲 | クリア画面で流し、隠しの後日談へ進む暗転でフェードアウト |

## 変換方法

```sh
ffmpeg -i 元の音源.wav -codec:a libmp3lame -q:a 4 出力.mp3
```

## 使っていない音源

時計・時間切れ・おばけの声（3・5）・カーソル移動音4、曲は 15秒版・プロモーション・居酒屋（琴あり／なし）・雑踏。Web 版には制限時間がなく、ヒントに登場するマドリンに音声は付けていません。
