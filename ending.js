// クリア画面と隠しの後日談のページ。どちらも #call（通話ダイアログ）の中に、下へスクロールして読む1枚のページとして出す（call.js）。
// 形は三栖田えれ(β)（elevator-crash-map）のクリア画面に合わせ、演出は付けずに文章と挿絵だけで見せる。
// 文章は content.js の game.ending / game.afterStory、見た目は ending.css。

// 属性値に入れる文字列（URL）の & と " を逃がす。
const attributeText = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

// X の投稿画面のURL。本文の下に、ストアと共有ページのURLを1行ずつ添える。
// Xは投稿の中の1つのURLの画像だけを出すので、画像を出したい共有ページを最後に置く。
function shareUrl({text, page}, siteUrl = game.siteUrl || new URL('./', location.href).href) {
  const share = new URL('https://twitter.com/intent/tweet');
  share.searchParams.set('text', [text, game.ending.promotion.storeUrl, new URL(page, siteUrl).href].join('\n'));
  return share.href;
}
function shareButton(share) {
  return `<a class="share-button" href="${attributeText(shareUrl(share))}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">𝕏</span> ${share.label} <span aria-hidden="true">↗</span></a>`;
}
// ページの一番下に置く、控えめな「最初から遊ぶ」。押したときの動きは call.js の showStoryPage で付ける。
const restartButton = () => `<p class="ending-restart"><button type="button" class="restart-button">${game.restartLabel}</button></p>`;
// 挿絵。読み込む前から場所を空けておき、読んでいる途中で文章がずれないように、縦横の大きさも書く。
const storyPicture = ({image, alt}) => `<img class="ending-picture" src="${image}" alt="${attributeText(alt)}" width="1280" height="720">`;
// 物語や紹介文を並べる。文字列は段落、{image, alt} は挿絵になる。
const storyParagraphs = lines => lines.map(line => typeof line === 'string' ? `<p>${line}</p>` : storyPicture(line)).join('');

function endingPage() {
  const {congratulations, heading, story, afterwordPicture, afterword, share, portal, promotion, fiction, credits} = game.ending;
  return `<article class="ending" tabindex="-1" aria-labelledby="ending-title">
    <header class="ending-opening">
      <p class="ending-label">${congratulations}</p>
      <h1 id="ending-title">${heading}</h1>
    </header>
    <div class="ending-story">
      ${storyParagraphs(story)}
      <div class="ending-share">
        ${shareButton(share)}
        <a class="portal-button" href="${attributeText(portal.url)}" target="_blank" rel="noopener noreferrer" aria-describedby="portal-description">${portal.label} <span aria-hidden="true">↗</span></a>
        <p id="portal-description">${portal.description}</p>
      </div>
    </div>
    <section class="ending-close">
      ${storyPicture(afterwordPicture)}
      <p class="ending-afterword">${afterword}</p>
    </section>
    <section class="ending-promotion" aria-labelledby="promotion-title">
      <p class="ending-question">${promotion.question}</p>
      <h2 id="promotion-title">${promotion.heading}</h2>
      ${storyParagraphs(promotion.paragraphs)}
      <div class="game-wordmark"><small>${promotion.genre}</small><strong>${promotion.title}</strong><span>${promotion.platform}</span></div>
      <a class="store-button" href="${attributeText(promotion.storeUrl)}" target="_blank" rel="noopener noreferrer">${promotion.storeLabel} <span aria-hidden="true">↗</span></a>
      ${storyPicture(promotion.keyVisual)}
    </section>
    <p class="ending-fiction">${fiction}</p>
    <section class="ending-credits" aria-labelledby="ending-credits-title">
      <h2 id="ending-credits-title">${credits.heading}</h2>
      <dl>${credits.roles.map(({role, name}) => `<div><dt>${role}</dt><dd>${name}</dd></div>`).join('')}</dl>
    </section>
    ${restartButton()}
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
    ${restartButton()}
  </article>`;
}
