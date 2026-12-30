// ==UserScript==
// @name         VK Music & Feed Ad Cleaner
// @namespace    vk-ad-cleaner
// @version      1.2.0
// @description  Блокировка рекламы + безопасное переключение треков при обрыве сети (ожидание сети + восстановление звука)
// @match        *://*.vk.ru/*
// @match        *://*.vk.com/*
// @match        *://*.vkvideo.ru/*
// @match        *://*.youtube.com/*
// @match        *://m.youtube.com/*
// @match        *://*.rutube.ru/*
// @run-at       document-start
// ==/UserScript==

(() => {
  // --- Маскировка сворачивания (как KeepBackPlay) ---
  try {
    Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
    Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
    document.addEventListener('visibilitychange', (e) => {
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener('blur', (e) => {
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener('pagehide', (e) => {
      e.stopImmediatePropagation();
    }, true);
  } catch (e) {}

  // --- iOS 27: аудио-сессия + обход паузы VK при сворачивании ---
  function armAudioSession() {
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'ambient';
        navigator.audioSession.type = 'playback';
      }
    } catch (e) {}
  }
  armAudioSession();
  window.addEventListener('pageshow', armAudioSession);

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
    #vk-offline-toast {
      position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%);
      background: rgba(0,0,0,0.85); color: #fff; padding: 10px 16px;
      border-radius: 12px; font-size: 14px; z-index: 99999;
      pointer-events: none;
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
      // currentTime — только для видео (аудио может сбивать Media Session на iOS)
      if (media.tagName === 'VIDEO' && Number.isFinite(media.duration) && media.duration > 0 && media.currentTime < media.duration - 0.15) {
        media.currentTime = media.duration - 0.05;
      }
    });
  }

  // --- Media Session для фонового воспроизведения на iOS ---
  function updateMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const media = document.querySelector('audio, video');
    if (!media) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: document.title || 'VK Music',
        artist: 'VK',
        album: 'VK Music',
      });
    } catch (e) {}
    try {
      navigator.mediaSession.setActionHandler('play', () => media.play());
      navigator.mediaSession.setActionHandler('pause', () => media.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        const btn = document.querySelector('[class*="skip_forward"]');
        if (btn) btn.click();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        const btn = document.querySelector('[class*="skip_back"]');
        if (btn) btn.click();
      });
    } catch (e) {}
    navigator.mediaSession.playbackState = media.paused ? 'paused' : 'playing';
  }

  // --- Безопасное переключение при офлайне ---
  let pendingAction = null;
  let toastEl = null;
  let retryTimer = null;

  function showToast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'vk-offline-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.style.display = 'block';
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.style.display = 'none'; }, 2500);
  }

  function isOnline() {
    return navigator.onLine !== false;
  }

  // Проверка реальной доступности (лёгкий запрос)
  function checkRealOnline(cb) {
    if (!isOnline()) return cb(false);
    fetch(location.origin + '/favicon.ico', { method: 'HEAD', cache: 'no-store' })
      .then(() => cb(true))
      .catch(() => cb(false));
  }

  const SWITCH_SELECTOR = [
    'button[aria-label*="Next" i]',
    'button[aria-label*="Следующий" i]',
    'button[aria-label*="Previous" i]',
    'button[aria-label*="Предыдущий" i]',
    '[class*="next" i]',
    '[class*="prev" i]',
    '[class*="audio_row"]',
    '[class*="audio-item"]'
  ].join(',');

  document.addEventListener('click', (e) => {
    const target = e.target.closest(SWITCH_SELECTOR);
    if (!target) return;
    if (!isOnline()) {
      e.stopPropagation();
      e.preventDefault();
      pendingAction = () => { try { target.click(); } catch (err) {} };
      showToast('Нет сети. Переключение после восстановления');
      return;
    }
    // Если сеть формально есть, но аудио не грузится — тоже отложим
    const media = document.querySelector('audio, video');
    if (media && media.readyState === 0 && media.error) {
      e.stopPropagation();
      e.preventDefault();
      pendingAction = () => { try { target.click(); } catch (err) {} };
      showToast('Сеть нестабильна. Повтор после восстановления');
    }
  }, true);

  // Обёртка MediaSession (локскрин / Control Center)
  if ('mediaSession' in navigator) {
    const origSet = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    const wrapped = {};
    navigator.mediaSession.setActionHandler = (action, handler) => {
      if (action === 'nexttrack' || action === 'previoustrack') {
        wrapped[action] = handler;
        return origSet(action, (details) => {
          if (!isOnline()) {
            pendingAction = () => { if (wrapped[action]) wrapped[action](details); };
            showToast('Нет сети. Переключение после восстановления');
            return;
          }
          if (handler) handler(details);
        });
      }
      // play/pause и остальные — пропускаем как есть (не перехватываем)
      return origSet(action, handler);
    };
  }

  // После переключения — убедиться, что звук пошёл (до 20 попыток, ~16 сек)
  function clickPlayFallback() {
    const candidates = [
      'button[aria-label*="Play" i]',
      'button[aria-label*="Воспроизвести" i]',
      '[class*="audio_player"] button[class*="play" i]',
      '[class*="audio-player"] button[class*="play" i]',
      '[data-testid*="play" i]',
      '.audio_row__play_btn'
    ];
    for (const sel of candidates) {
      const btn = document.querySelector(sel);
      if (btn && !btn.disabled) { btn.click(); return true; }
    }
    return false;
  }

  function ensurePlaying(attempt = 0, triedFallback = false) {
    if (attempt > 20) return;
    const media = document.querySelector('audio, video');
    if (media && media.currentSrc) {
      if (media.paused) media.play().catch(() => {});
      if (media.readyState < 2 || media.paused) {
        retryTimer = setTimeout(() => ensurePlaying(attempt + 1, triedFallback), 800);
      }
    } else if (!triedFallback) {
      // Медиа нет — один раз пробуем кликнуть Play в интерфейсе
      const clicked = clickPlayFallback();
      retryTimer = setTimeout(() => ensurePlaying(attempt + 1, clicked), 800);
    } else {
      retryTimer = setTimeout(() => ensurePlaying(attempt + 1, true), 800);
    }
  }

  function runPendingWhenOnline(attempt = 0) {
    if (!pendingAction) return;
    if (attempt > 40) return; // ждём до ~40 сек
    checkRealOnline((ok) => {
      if (ok) {
        const act = pendingAction;
        pendingAction = null;
        showToast('Сеть вернулась. Переключаем…');
        setTimeout(() => {
          try { act(); } catch (err) {}
          setTimeout(() => ensurePlaying(0), 1000);
        }, 400);
      } else {
        setTimeout(() => runPendingWhenOnline(attempt + 1), 1000);
      }
    });
  }

  new MutationObserver(clean).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(clean, 350);

  // --- VK ставит на паузу при сворачивании — возвращаем звук ---
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'ambient';
        navigator.audioSession.type = 'playback';
      }
    } catch (err) {}
    const media = document.querySelector('audio, video');
    if (media && media.paused && !media.ended) {
      media.play().catch(() => {});
    }
  });

  // --- iOS 27: bug 328988 — <audio> остаётся paused после canplay ---
  document.addEventListener('canplay', (e) => {
    const el = e.target;
    if (!el || el.tagName !== 'AUDIO') return;
    // Перезарядить аудио-сессию (iOS 27 bug 323104)
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'ambient';
        navigator.audioSession.type = 'playback';
      }
    } catch (err) {}
    // Добить paused-элемент (iOS 27 bug 328988)
    if (el.paused && !el.ended) {
      setTimeout(() => {
        if (el.paused) el.play().catch(() => {});
      }, 500);
    }
  }, true);
})();