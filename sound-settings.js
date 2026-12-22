// =====================================================================
// 効果音（SE）と曲の音量設定ファイル
// ---------------------------------------------------------------------
// このファイルは数値の調整専用です。ここを書き換えてブラウザーを再読み込みすれば反映されます。
//
// ■ 音量（volume）のルール
//   0   … まったく鳴らない
//   1   … 最大の音量（音源ファイルそのままの大きさ）
//   0.5 … 最大の半分
//   0〜1 の外の値を書いても、0〜1 の範囲に収めて鳴らします。
//
// ■ 場面ごとに別々に設定できます
//   同じ音源（file）でも、場面（下の sounds の1行）ごとに音量を変えられます。
//   例: ui_ok.mp3 は「魔法を覚えた」「筆記の合格」「実技の次の問へ」「電話に応答」で使っていますが、
//       spellLearned / writtenPassed / puzzleNext / callAnswer の volume をそれぞれ変えれば、場面ごとに大きさが変わります。
//
// ■ 音源を差し替えたいとき
//   file に assets/sounds/ の中の mp3 のパスを書きます（一覧と元の音源は assets/sounds/README.md）。
//   file を null にしても、その場面は鳴らなくなります。
//
// ■ 実際に鳴る大きさ
//   各場面の volume × masterVolume
//   例: volume 0.6、masterVolume 0.5 なら 0.3 の大きさで鳴ります。
// =====================================================================
const soundSettings = {
  // 全体の音量。すべての効果音と曲に掛け算されます。
  // 0 にするとゲーム全体が無音、1 で各場面の volume のとおりに鳴ります。
  // 「全部ちょっと大きい／小さい」ときは、各場面ではなくここを変えると楽です。
  masterVolume: 1,

  // クリア画面の曲（endingMusic）を消すときに、何秒かけて小さくしていくか。
  // 大きいほどゆっくり消え、0 に近いほどブツッと止まります（0 より大きい数にしてください）。
  musicFadeOut: 1.5,

  // タスクバー右下のスピーカー（音量ウィンドウ）の最初の状態。
  // プレイヤーが一度でも動かすと、その設定がブラウザーに保存され、次からはそちらが使われます。
  // プレイヤーの音量は masterVolume と各場面の volume にさらに掛け算されます（1 なら、このファイルの設定どおり）。
  volumeControl: {
    // 初めて開いたときの音量。0 で鳴らない、1 で最大（つまみが一番上）。
    initialVolume: 1,
    // 初めて開いたときにミュート（音を消した状態）にするか。true でミュート、false で鳴る。
    initialMuted: false
  },

  // 場面ごとの音。左の名前がプログラムの中で鳴らす場面です。
  // 「鳴る場面」は画面上で何をしたときか、「音源」は Unity 版での使いどころです。
  sounds: {
    // ── チャット（同期とのメッセージ） ─────────────────────────
    // 鳴る場面: 自分がメッセージを送ったとき
    // 音源: 魔法コマンドを1文字入力
    messageSend:     { file: 'assets/sounds/command_input.mp3',   volume: 0.3 },
    // 鳴る場面: 同期からメッセージが届いたとき
    //   ※ 他の音が鳴っている最中に届いた場合は、重ならないよう鳴らしません。
    // 音源: ストーリーを送る
    messageReceive:  { file: 'assets/sounds/paper3.mp3',          volume: 0.1 },

    // ── 筆記試験 ──────────────────────────────────────
    // 鳴る場面: 筆記試験で選択肢（ラジオボタン）を選んだとき
    // 音源: カーソル移動
    answerSelect:    { file: 'assets/sounds/ui_cursor_move.mp3',  volume: 0.1 },
    // 鳴る場面: 筆記試験を提出して不合格だったとき
    // 音源: ゲームオーバーの笑い声（不合格の音は、筆記・実技で共通。下の practicalFailed と同じ）
    writtenFailed:   { file: 'assets/sounds/game_over_laugh.mp3', volume: 0.2 },
    // 鳴る場面: 筆記試験を提出して合格だったとき
    // 音源: 決定（合格・正解の音は、筆記・実技で共通。下の puzzleNext と同じ）
    writtenPassed:   { file: 'assets/sounds/ui_ok.mp3',           volume: 0.5 },

    // ── 魔法 ─────────────────────────────────────────
    // 鳴る場面: 同期の発言の魔法の名前を押して、魔法を覚えたとき（説明のダイアログが出る）
    // 音源: 決定
    spellLearned:    { file: 'assets/sounds/ui_ok.mp3',           volume: 0.5 },
    // 鳴る場面: 魔法を覚えたダイアログを「会話に戻る」で閉じたとき
    // 音源: キャンセル
    spellDialogClose:{ file: 'assets/sounds/ui_cancel.mp3',       volume: 0.3 },
    // 鳴る場面: 画面左下のスタートメニューを開いた・閉じたとき
    // 音源: カーソル移動
    menuToggle:      { file: 'assets/sounds/ui_cursor_move.mp3',  volume: 0.3 },
    // 鳴る場面: スタートメニューから魔法を使った瞬間（魔法陣が出る）。どの魔法でも共通
    //   ※ 魔法が効いて変化が起きた瞬間の音は、下の spellChangeSounds で魔法ごとに設定します。
    // 音源: 魔法コマンド成功（魔法陣が出る）
    spellCast:       { file: 'assets/sounds/magic_cast.mp3',      volume: 0.8 },

    // ── ヒント（画面右下） ─────────────────────────────────
    // 鳴る場面: ヒントウィンドウを開いたとき
    // 音源: ルールブックをめくる
    hintOpen:        { file: 'assets/sounds/paper2.mp3',          volume: 0.6 },
    // 鳴る場面: ヒントウィンドウを閉じたとき
    // 音源: ポーズを閉じる
    hintClose:       { file: 'assets/sounds/paper2.mp3',          volume: 0.2 },

    // ── 実技試験（間取りパズル） ──────────────────────────────
    // 鳴る場面: パーツを盤面の置ける位置に置いたとき
    // 音源: ご褒美の写真を置く
    piecePlaced:     { file: 'assets/sounds/paper3.mp3',          volume: 0.3 },
    // 鳴る場面: 盤面に置いてあったパーツをトレイに戻したとき（トレイの中で動かしただけでは鳴らない）
    // 音源: 魔法コマンドを1文字消す
    pieceReturned:   { file: 'assets/sounds/command_erase.mp3',   volume: 0.1 },
    // 鳴る場面: パーツを盤面の置けない位置に落として、元に戻ったとき
    // 音源: それ以上動かせない
    pieceBlocked:    { file: 'assets/sounds/ui_blocked.mp3',      volume: 0.1 },
    // 鳴る場面: 「全部戻す」を押したとき（盤面にパーツが1つもないときは鳴らない）
    // 音源: キャンセル
    puzzleReset:     { file: 'assets/sounds/ui_cancel.mp3',       volume: 0.4 },
    // 鳴る場面: 「解答する」を押して、確認のダイアログが出たとき
    // 音源: ポーズを開く
    puzzleConfirm:   { file: 'assets/sounds/paper2.mp3',          volume: 0.6 },
    // 鳴る場面: 解答確認のダイアログで「いいえ」を押したとき
    // 音源: キャンセル
    answerCancel:    { file: 'assets/sounds/ui_cancel.mp3',       volume: 0.3 },
    // 鳴る場面: 解答が正解で、次の問へ進んだとき（最後の問では鳴らず、hired が鳴る）
    // 音源: 決定（合格・正解の音は、筆記・実技で共通。上の writtenPassed と同じ）
    puzzleNext:      { file: 'assets/sounds/ui_ok.mp3',           volume: 0.5 },
    // 鳴る場面: 実技試験で不正解だったとき
    // 音源: ゲームオーバーの笑い声（不合格の音は、筆記・実技で共通。上の writtenFailed と同じ）
    practicalFailed: { file: 'assets/sounds/game_over_laugh.mp3', volume: 0.2 },
    // 鳴る場面: 実技試験の最後の問に正解して、採用が決まったとき
    // 音源: ステージクリア
    hired:           { file: 'assets/sounds/stage_clear.mp3',     volume: 0.7 },

    // ── 合格後の電話・クリア画面 ──────────────────────────────
    // 鳴る場面: かかってきた電話の応答ボタン（返事の選択肢）を押したとき
    // 音源: 決定
    callAnswer:      { file: 'assets/sounds/ui_ok.mp3',           volume: 0.4 },
    // 鳴る場面: クリア画面で流れる曲。隠しの後日談へ進む暗転で musicFadeOut の秒数をかけて消える
    // 音源: 30秒版の曲
    endingMusic:     { file: 'assets/sounds/bgm_ending.mp3',      volume: 0.15 },

    // ── タスクバーの音量 ────────────────────────────────────
    // 鳴る場面: 音量ウィンドウのつまみを動かして指を離したとき（新しい音量の聞こえ方の確認用）
    //   ※ この音にもプレイヤーの音量が掛かるので、選んだ大きさで鳴ります。
    // 音源: 決定
    volumePreview:   { file: 'assets/sounds/ui_ok.mp3',           volume: 0.5 }
  },

  // 魔法が効いて、OSに変化が起きた瞬間の音。魔法ごとに設定します。
  // （魔法を使った瞬間の共通の音は、上の sounds.spellCast です）
  spellChangeSounds: {
    // 鳴る場面: カギアケールで、魔法就職のアドレスバーの錠前が外れるとき
    // 音源: 扉の鍵を開ける
    unlock: { file: 'assets/sounds/door_unlock.mp3',    volume: 0.7 },
    // 鳴る場面: トビダースで、間取り図を拡大・縮小できるようになるとき
    // 音源: 鏡のリングをひねって魔法が効いた
    expand: { file: 'assets/sounds/command_repeat.mp3', volume: 0.7 },
    // 鳴る場面: タスケーテで、案内役を呼ぶとき・クリア画面から隠しの後日談へ進むとき
    // 音源: Unity 版のタスケールで脱出したときの見え方の変化
    rescue: { file: 'assets/sounds/view_change.mp3',    volume: 0.6 }
  }
};
