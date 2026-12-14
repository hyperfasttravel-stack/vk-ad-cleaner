(() => {
  const AD_TEXT_RE = /(реклама|пропустить через|пропустить рекламу|спонсор|установить игру|играть бесплатно)/i;
  const SKIP_SELECTORS = [
    '[class*="skip"]',
    '[data-testid*="skip"]',
    '.audio_ad_skip',
    'button[aria-label*="Пропустить"]',
    'button[aria-label*="Закрыть"]'
  ];

  let currentVolume = 0.8;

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

  let toastTimer = null;
  function showMusicHud(text) {
    const root = document.body || document.documentElement;
    if (!root) return;
    let hud = document.getElementById('vk-music-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'vk-music-hud';
      Object.assign(hud.style, {
        position: 'fixed', bottom: '24px', right: '24px', zIndex: '2147483647',
        background: 'rgba(18, 22, 31, 0.94)', color: '#fff',
        border: '1px solid rgba(124, 77, 255, 0.85)', padding: '10px 16px',
        borderRadius: '10px', fontFamily: 'system-ui, sans-serif',
        fontSize: '13.5px', fontWeight: '700', pointerEvents: 'none',
        boxShadow: '0 8px 24px rgba(0,0,0,0.55)', transition: 'opacity 0.2s'
      });
      root.appendChild(hud);
    }
    hud.textContent = text;
    hud.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { hud.style.opacity = '0'; }, 1600);
  }

  function findAndClickTrackButton(direction) {
    const iconSel = direction === 'next' ? '[class*="skip_forward"]' : '[class*="skip_back"]';
    const icons = document.querySelectorAll(iconSel);
    for (const icon of icons) {
      const clickable = icon.closest('button, [role="button"], a') || icon.parentElement;
      if (clickable && clickable.offsetParent !== null) {
        clickable.click();
        return true;
      }
    }

    const kw = direction === 'next' ? /следующ|next|forward/i : /предыдущ|prev|backward/i;
    const candidates = document.querySelectorAll('button, [role="button"], a, div[aria-label], span[aria-label], div[title]');
    for (const el of candidates) {
      const meta = `${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''} ${el.className || ''}`;
      if (kw.test(meta) && el.offsetParent !== null) {
        el.click();
        return true;
      }
    }
    return false;
  }

  function changeVolume(delta) {
    currentVolume = Math.min(1, Math.max(0, +(currentVolume + delta).toFixed(2)));
    window.postMessage({ type: 'VK_SET_VOL', vol: currentVolume }, '*');
    document.querySelectorAll('audio, video').forEach((a) => { a.volume = currentVolume; });
    showMusicHud(`🔊 Громкость VK: ${Math.round(currentVolume * 100)}%`);
  }

  function runPlayerCommand(cmd) {
    if (cmd === 'next-track') {
      const ok = findAndClickTrackButton('next');
      showMusicHud(ok ? '⏭ Следующий трек' : '⚠️ Кнопка «Следующий» не найдена');
    } else if (cmd === 'prev-track') {
      const ok = findAndClickTrackButton('prev');
      showMusicHud(ok ? '⏮ Предыдущий трек' : '⚠️ Кнопка «Предыдущий» не найдена');
    } else if (cmd === 'vol-up') {
      changeVolume(0.1);
    } else if (cmd === 'vol-down') {
      changeVolume(-0.1);
    }
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.action) runPlayerCommand(msg.action);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!e.altKey || !e.shiftKey || e.ctrlKey) return;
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
