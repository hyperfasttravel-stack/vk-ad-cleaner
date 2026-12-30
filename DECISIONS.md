# DECISIONS — VK Music & Feed Ad Cleaner

## Фоновое воспроизведение на iOS 27

### Проблема
После обновления iOS (27.0–27.2) фоновое воспроизведение VK Music в Safari **перестало работать**: реклама блокировалась, но при сворачивании музыка останавливалась.

### Что пробовал
1. `navigator.audioSession.type = 'playback'` — не помогло.
2. `canplay` → принудительный `play()` — не помогло.
3. `visibilitychange` → `play()` — не помогло.
4. «Адресный трюк» (набрать `m.vk.com` заново) — не помогло.

### Что сработало
**Маскировка сворачивания** (как в KeepBackPlay):
- `Object.defineProperty(document, 'hidden', { get: () => false })`
- `Object.defineProperty(document, 'visibilityState', { get: () => 'visible' })`
- `document.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true)`
- `window.addEventListener('blur', e => e.stopImmediatePropagation(), true)`
- `window.addEventListener('pagehide', e => e.stopImmediatePropagation(), true)`

VK перестаёт получать сигнал «вкладка скрыта» и **не ставит музыку на паузу**.

### Почему это работает
- VK использует `document.visibilitychange` / `document.hidden` для остановки воспроизведения при сворачивании.
- Если сайт не получает событие — он **не ставит паузу**.
- Это **обходит логику VK**, а не баг WebKit.

### Итог
- **Реклама** — блокируется (VK, YouTube, RuTube — частично).
- **Фон** — работает (через маскировку `visibilitychange`).
- **KeepBackPlay** — больше не нужен (его логика встроена в userscript).

## Что пробовал (RuTube)
1. Блокировка по `.mp4` URL (`adriver.ru`, `pic.rtbcdn.ru/ssp/video/`, `weborama-tech.ru`, `runtime.strm.yandex.ru`).
2. Блокировка по CDN-доменам (`||ad.mail.ru^`, `||r.mradx.net^`, `||top-fwz1.mail.ru^`, `||vk.com/ads`, `||youtube.com/api/stats/ads`).
3. Блокировка по regex/пути (`||rutube.ru/api/v2/advertising`, `||rutube.ru/api/ads`, VPAID/AdFox: `adsdk.js`, `adfox.ru`).
4. Клик по кнопке «Пропустить» через `content.js` (`button[class*="skip"]`, `[class*="ad-skip"]`).
5. Перемотка рекламного `<video>` (`currentTime = duration`).

## Что получил
- Реклама RuTube приходит **динамическими `.mp4`-сегментами** с хешированными именами (`7128f50092f3.mp4`, `959313414a45.mp4`, `Alfa_Referral_Program_December_Rutube_1920p.mp4` и т.д.).
- Имена и CDN **меняются** от ролика к ролику (`adriver.ru`, `pic.rtbcdn.ru/ssp/video/`, `weborama-tech.ru`, `runtime.strm.yandex.ru`).
- **Реклама и основное видео лежат на одном CDN** (`adriver.ru/mf/.../*.mp4`). DNR блокирует по URL, а URL рекламы и фильма **не отличаются** по структуре.
- `runtime.strm.yandex.ru` при блокировке **ломает основное видео**.
- `||rutube.ru/api/ads` и `||rutube.ru/api/v2/advertising` — **ломают плеер** (он ждёт ответа перед запуском).
- Клик по «Пропустить» срабатывает **не всегда** (VPAID-реклама может не иметь кнопки, появляется через 5–30 сек).
- Перемотка `currentTime = duration` перематывает **и фильм** (тот же `<video data-testid="video">`).

## Почему не работает через DNR
- DNR (`declarativeNetRequest`) блокирует **по URL**, но у рекламы и контента **одинаковые URL-паттерны** (`adriver.ru/mf/.../*.mp4`).
- Нет **общего признака** (например, `ad` в пути), по которому можно отличить рекламу от фильма.
- **Скриптлеты** (инъекции JS, подмена `video`/`ad`-объектов), которые использует uBlock Origin, **не поддерживаются DNR**.

## Что нужно для полной блокировки (следующий этап, если будет)
- **Анализ медиа-потока** (перехват `MediaSource`/`SourceBuffer` в `audio_hook.js` или отдельном скрипте).
- **Подмена ответа** (200 / пустой сегмент) — требует **прокси** или **service worker**.
- Либо **uBlock Origin Lite + RuAdList** (готовое решение, блокирует RuTube без поломки плеера).
