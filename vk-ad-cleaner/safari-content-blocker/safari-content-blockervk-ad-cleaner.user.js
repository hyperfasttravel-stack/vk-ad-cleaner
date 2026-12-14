// ==UserScript==
// @name         VK Music & Feed Ad Cleaner
// @namespace    vk-ad-cleaner
// @version      1.0.0
// @description  Скрывает рекламу и пропускает рекламные вставки в мобильном Safari
// @match        *://*about:sanitized*
// @match        *://*.vk.ru/*
// @run-at       document-start
// ==/UserScript==

(() => {
  const style = document.createElement('style');
  style.textContent = `
    #ads_left, .ads_ad_box, .ads_ad_box_web, [data-ad-block],
    [data-testid="left_ads"], [data-testid="post_ad_label"],
    .wall_marked_as_ads, .audio_ad_wrap, .audio_ad_container,
    [class*="AudioAd"], [class*="VideoAd"], [class*="ad_banner"] {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  const AD_TEXT_RE = /(реклама|пропустить через|пропустить рекламу|спонсор|установить игру|играть бесплатно)/i;
  const SKIP_SEL = '[class*="skip"], [data-testid*="skip"], .audio_ad_skip, button[aria-label*="Пропустить"], button[aria-label*="Закрыть"]';

  function clean() {
    document.querySelectorAll(SKIP_SEL).forEach((btn) => {
      const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim();
      if (AD_TEXT_RE.test(label) && !btn.disabled) btn.click();
    });

    document.querySelectorAll('audio, video').forEach((media) => {
      const isAd = Boolean(media.closest('[class*="ad" i], [data-ad], .audio_ad_wrap')) ||
        /mradx|ad\.mail\.ru|target\.my\.com/i.test(media.currentSrc || '');
      if (!isAd) return;
      media.muted = true;
      media.playbackRate = 16;
      if (Number.isFinite(media.duration) && media.duration > 0 && media.currentTime < media.duration - 0.15) {
        media.currentTime = media.duration - 0.05;
      }
    });
  }

  new MutationObserver(clean).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(clean, 350);
})();
