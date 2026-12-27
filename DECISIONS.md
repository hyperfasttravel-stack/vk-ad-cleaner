# DECISIONS — VK Music & Feed Ad Cleaner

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
