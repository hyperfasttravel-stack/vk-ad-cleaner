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
        if (AD_TEXT_RE.test(label) && !btn.disabled) btn.click();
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

  // Всплывающая плашка индикатора
  let toastTimer = null;
  function showMusicHud(text) {
    if (!document.body) return;
    let hud = document.getElementById('vk-music-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'vk-music-hud';
      Object.assign(hud.style, {
        position: 'fixed', bottom: '24px', right: '24px', zIndex: '2147483647',
        background: 'rgba(18, 22, 31, 0.92)', color: '#fff',
        border: '1px solid rgba(124, 77, 255, 0.7)', padding: '10px 16px',
        borderRadius: '10px', fontFamily: 'system-ui, sans-serif',
        fontSize: '13.5px', fontWeight: '700', pointerEvents: 'none',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)', transition: 'opacity 0.2s'
      });
      document.body.appendChild(hud);
    }
    hud.textContent = text;
    hud.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { hud.style.opacity = '0'; }, 1600);
  }

  function clickControl(selectors) {
    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (btn) { btn.click(); return true; }
    }
    return false;
  }

  function changeVolume(delta) {
    let newVol = null;
    if (window.ap && typeof window.ap.getVolume === 'function' && typeof window.ap.setVolume === 'function') {
      newVol = Math.min(1, Math.max(0, +(window.ap.getVolume() + delta).toFixed(2)));
      window.ap.setVolume(newVol);
    }
    document.querySelectorAll('audio').forEach((a) => {
      const base = newVol !== null ? newVol : Math.min(1, Math.max(0, +(a.volume + delta).toFixed(2)));
      a.volume = base;
      newVol = base;
    });
    if (newVol !== null) {
      showMusicHud(`🔊 Громкость VK: ${Math.round(newVol * 100)}%`);
    }
  }

  function runPlayerCommand(cmd) {
    if (cmd === 'next-track') {
      if (clickControl(['.top_audio_player_next', '[data-testid="audio-player-next"]', 'button[aria-label*="Следующий"]'])) {
        showMusicHud('⏭ Следующий трек');
      }
    } else if (cmd === 'prev-track') {
      if (clickControl(['.top_audio_player_prev', '[data-testid="audio-player-prev"]', 'button[aria-label*="Предыдущий"]'])) {
        showMusicHud('⏮ Предыдущий трек');
      }
    } else if (cmd === 'vol-up') {
      changeVolume(0.1);
    } else if (cmd === 'vol-down') {
      changeVolume(-0.1);
    }
  }

  // Слушаем команды от background.js (работает даже при свёрнутом браузере)
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.action) runPlayerCommand(msg.action);
    });
  }

  // Дублируем локально внутри вкладки VK
  window.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.shiftKey) return;
    if (e.code === 'ArrowRight') { e.preventDefault(); runPlayerCommand('next-track'); }
    if (e.code === 'ArrowLeft') { e.preventDefault(); runPlayerCommand('prev-track'); }
    if (e.code === 'ArrowUp') { e.preventDefault(); runPlayerCommand('vol-up'); }
    if (e.code === 'ArrowDown') { e.preventDefault(); runPlayerCommand('vol-down'); }
  });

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
