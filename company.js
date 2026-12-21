// 会社案内の仮画像と募集原稿。カウンターは作中の表示専用。
const company = {
  images: {
    mark: 'assets/company/mark.svg',
    city: 'assets/company/city.webp',
    president: 'assets/company/president.webp'
  },
  visitor: '00186306',
  jobs: [
    ['house', '魔法不動産営業', '空き家を訪ね、持ち主の方に買取りをご提案。お留守の際は、まず家のお話を伺います。'],
    ['ghost', 'オバケ退治士', '現場で間取り図を広げ、オバケの隠れ場所を特定。正しい呪文で、一室ずつ退治します。'],
    ['search', '間取り測量士', '建物の内と外から寸法を測り、図面にはない「もうひと部屋」を探し出します。'],
    ['paper', '呪文設計技師', '日当たり、風通し、階段の行き先。住まいの悩みに合わせ、物件ごとに呪文を組み立てます。'],
    ['unlock', '合鍵錬成師', '鍵穴に残った記憶を頼りに、失われた玄関の鍵を復元します。手先の器用な方を歓迎します。'],
    ['hat', '街区結界プランナー', '通学路から商店街まで、街を丸ごと守る結界を設計。市役所や地元の方との折衝も担当します。'],
    ['clock', '時空管理員', '各支店の時計を本社の時計に合わせます。一日の長さが違う部署には出向いて調整します。'],
    ['mail', '迷い家案内係', 'ご入居後の相談窓口です。引っ越し先の家がまた移動したときは、新しい住所をお知らせします。']
  ]
};

function homepage(reviewingHome) {
  const { images, visitor, jobs } = company;
  const positions = jobs.map(([symbol, name, description]) => `
    <tr><th scope="row">${icon(symbol)}${name}</th><td>${description}</td></tr>`).join('');
  return `<div class="home" id="company-top" tabindex="-1">
    <header class="company-heading" data-assemble="header">
      <div class="company-logo">
        <img src="${images.mark}" alt="">
        <div>マドリカ不動産<small lang="en">MADORICA REAL ESTATE</small></div>
      </div>
      <div class="company-counter">あなたは <b>${visitor}</b> 番目のお客様です。</div>
    </header>
    <div class="company-sky" data-assemble>
      <img src="${images.city}" alt="海を望む街と、赤い屋根の本社時計塔へほうきで向かう社員">
      <h1>この街に、<br>あなたの魔法を。</h1>
    </div>
    <nav aria-label="マドリカ不動産 目次" data-assemble="side">
      <a href="#company-profile">会社案内</a>
      <a href="#company-message">社長挨拶</a>
      <a href="#company-jobs">募集職種</a>
      <a href="#company-terms">募集要項</a>
      <a href="#company-exam">受験案内</a>
    </nav>
    <div class="company-body">
      <div class="company-main">
        <section data-assemble="late">
          <h2>採用情報<small lang="en">RECRUIT</small></h2>
          <p class="company-notice"><b lang="en">NEW!</b> 新入社員を募集しています！</p>
          <p>魔法学校第306期生の皆さん、私たちと一緒に、空き家にもう一度明かりをともしませんか。魔法をこれから覚える方も歓迎いたします。</p>
          <h3 id="company-jobs" tabindex="-1">募集職種</h3>
          <table aria-labelledby="company-jobs" class="company-jobs">
            <tbody>${positions}</tbody>
          </table>
        </section>
        <section id="company-terms" tabindex="-1" data-assemble="late">
          <h2>募集要項<small lang="en">GUIDELINES</small></h2>
          <table aria-label="勤務条件">
            <tbody>
              <tr><th scope="row">応募資格</th><td>魔法学校卒業見込みの方。専攻・得意呪文は問いません。</td></tr>
              <tr><th scope="row">勤務地</th><td>本社（三栖田駅北口）および各支店。配属先は入社後に間取り図でお知らせします。</td></tr>
              <tr><th scope="row">初任給</th><td><strong>月給 80万円</strong>（別途、残業手当を全額支給）<br>この高収入を使う時間がつくれるかどうかは、あなた次第です。</td></tr>
              <tr><th scope="row">勤務時間</th><td>午前9時より、業務終了まで。<br>終業の鐘は、全社員の業務が終わり次第鳴ります。</td></tr>
              <tr><th scope="row">福利厚生</th><td>三食付き。社内に大浴場・仮眠室・理髪室を完備。ご自宅に戻ることなく、明日の朝をお迎えいただけます。</td></tr>
            </tbody>
          </table>
        </section>
      </div>
      <div class="company-side">
        <section id="company-message" tabindex="-1" data-assemble="late">
          <h2>社長ご挨拶<small lang="en">MESSAGE</small></h2>
          <figure>
            <img src="${images.president}" alt="深いつばの魔女帽をかぶり、微笑むマドリカ社長">
            <figcaption>代表取締役社長　<b>マドリカ</b></figcaption>
          </figure>
          <p>はじめまして。<br>……で、よろしかったかしら。</p>
          <p>窓際のお席、空けてございますよ。あなたがお好きな、時計塔のよく見える、あのお席です。</p>
          <p>難しいことは、何ひとつお考えにならなくてよろしいの。わたくしが何をお願いしても、にっこり「はい」とお返事をくださる。そういう方と、ずっと一緒に働きたいのです。<br>ご自分のお考えは、どうぞご自宅に置いていらしてね。……もっとも、ご自宅にお帰りになる日は、あまりございませんけれど。</p>
          <p>あら、まだこちらで働いたことがない？　では、机の引き出しにある、あのお写真はどなたのものでしょうね。</p>
          <p>それでは、また明日の朝に。</p>
        </section>
        <section id="company-profile" tabindex="-1" data-assemble="late">
          <h2>会社案内<small lang="en">PROFILE</small></h2>
          <p>マドリカ不動産は、長く買い手のつかなかった住宅や商業ビルを自社で買い取り、魔法と建築の技術で再生する総合不動産会社です。</p>
          <table aria-label="会社概要"><tbody>
            <tr><th scope="row">商号</th><td>マドリカ不動産株式会社</td></tr>
            <tr><th scope="row">本社</th><td>三栖田市中央1丁目</td></tr>
            <tr><th scope="row">社員数</th><td>186名</td></tr>
            <tr><th scope="row">事業所</th><td>本社・全国12支店</td></tr>
          </tbody></table>
          <h3>街づくりの実績</h3>
          <p><strong>港南地区再生事業</strong><br>市と商店会の皆様とともに、三栖川の河口に近い倉庫街の一角を、住宅420戸と市場、図書館を備えた海辺の街に生まれ変わらせました。</p>
        </section>
      </div>
    </div>
    <section id="company-exam" tabindex="-1" data-assemble="late">
      <h2>受験案内<small lang="en">WEB EXAM</small></h2>
      <p>全職種共通のWeb試験（選択式・全${game.questions.length}問）と実技試験（全${floorplans.levels.length}問）で選考します。<br>制限時間はありません。</p>
      <button type="button" data-action="start">${icon('exam')}${reviewingHome ? '試験に戻る' : 'Web試験を受ける'}　→</button>
    </section>
    <footer data-assemble="late">
      <a href="#company-top">▲ ページの先頭へ</a>
      <small lang="en">Copyright &copy; MADORICA REAL ESTATE CO., LTD. All Rights Reserved.</small>
    </footer>
  </div>`;
}
