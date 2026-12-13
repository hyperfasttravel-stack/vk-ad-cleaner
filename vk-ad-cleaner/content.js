(() => {
  const AD_TEXT_RE = /(реклама|пропустить через|пропустить рекламу|спонсор|установить игру|играть бесплатно)/i;
  const SKIP_SELECTORS = [
    '[class*="skip"]',
    '[data-testid*="skip"]',
    '.audio_ad_skip',
    'button[aria-label*="Пропустить"]',
    'button[aria-label*="Закрыть"]'
  ];

  function removeDynamicAds() {
    document.querySelectorAll('.feed_row, [class*="AudioAd"], [class*="VideoAd"]').forEach((node) => {
      if (node.dataset.vkCleaned === '1') return;
      const text = (node.innerText || '').trim();
      if (
        node.matches('[class*="AudioAd"], [class*="VideoAd"]') ||
        (node.classList.contains('feed_row') && /\bРеклама\b/.test(text.slice(0, 120)))
      ) {
        node.style.setProperty('display', 'none', 'important');
        node.dataset.vkCleaned = '1';
      }
    });

    SKIP_SELECTORS.forEach((sel) => {
      document.querySelectorAll(sel).forEach((btn) => {
        const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim();
        if (AD_TEXT_RE.test(label) && !btn.disabled) {
          btn.click();
        }
      });
    });
  }

  function handleMediaAds() {
    document.querySelectorAll('audio, video').forEach((media) => {
      const wrap = media.closest('[class*="ad" i], [data-ad], .audio_ad_wrap');
      const isAdMedia = Boolean(wrap) || /mradx|ad\.mail\.ru|target\.my\.com/i.test(media.currentSrc || '');
      if (!isAdMedia) return;

      media.muted = true;
      media.playbackRate = 16;
      if (Number.isFinite(media.duration) && media.duration > 0 && media.currentTime < media.duration - 0.15) {
        media.currentTime = media.duration - 0.05;
      }
    });
  }

  const observer = new MutationObserver(() => {
    removeDynamicAds();
    handleMediaAds();
  });

  function start() {
    if (document.documentElement) {
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    removeDynamicAds();
    handleMediaAds();
    setInterval(handleMediaAds, 350);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
