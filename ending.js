// クリア画面と隠しの後日談のページ。どちらも #call（通話ダイアログ）の中に、下へスクロールして読む1枚のページとして出す（call.js）。
// 形は三栖田えれ(β)（elevator-crash-map）のクリア画面に合わせ、演出は付けずに文章だけで見せる。
// 文章は content.js の game.ending / game.afterStory、見た目は ending.css。

// 属性値に入れる文字列（URL）の & と " を逃がす。
const attributeText = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

// X の投稿画面のURL。三栖田えれ(β)と同じく、本文に投稿するページのURLを添える。
function shareUrl(text, siteUrl = game.siteUrl || new URL('./', location.href).href) {
  const share = new URL('https://twitter.com/intent/tweet');
  share.searchParams.set('text', text);
  share.searchParams.set('url', siteUrl);
  return share.href;
}
function shareButton({label, text}) {
  return `<a class="share-button" href="${attributeText(shareUrl(text))}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">𝕏</span> ${label} <span aria-hidden="true">↗</span></a>`;
}
const storyParagraphs = lines => lines.map(text => `<p>${text}</p>`).join('');

function endingPage() {
  const {congratulations, heading, story, afterword, share, promotion, fiction} = game.ending;
  return `<article class="ending" tabindex="-1" aria-labelledby="ending-title">
    <header class="ending-opening">
      <p class="ending-label">${congratulations}</p>
      <h1 id="ending-title">${heading}</h1>
    </header>
    <div class="ending-story">${storyParagraphs(story)}</div>
    <section class="ending-close">
      <p class="ending-afterword">${afterword}</p>
      ${shareButton(share)}
    </section>
    <section class="ending-promotion" aria-labelledby="promotion-title">
      <p class="ending-question">${promotion.question}</p>
      <h2 id="promotion-title">${promotion.heading}</h2>
      ${storyParagraphs(promotion.paragraphs)}
      <div class="game-wordmark"><small>${promotion.genre}</small><strong>${promotion.title}</strong><span>${promotion.platform}</span></div>
      <a class="store-button" href="${attributeText(promotion.storeUrl)}" target="_blank" rel="noopener noreferrer">${promotion.storeLabel} <span aria-hidden="true">↗</span></a>
    </section>
    <p class="ending-fiction">${fiction}</p>
  </article>`;
}

// 隠しの後日談。見出しは物語を読み終えた最後に出す。
function afterStoryPage() {
  const {label, story, heading, share} = game.afterStory;
  return `<article class="ending after-story" tabindex="-1" aria-labelledby="after-story-title">
    <p class="ending-label">${label}</p>
    <div class="ending-story">${storyParagraphs(story)}</div>
    <section class="ending-close">
      <h1 id="after-story-title">${heading}</h1>
      ${shareButton(share)}
    </section>
  </article>`;
}
