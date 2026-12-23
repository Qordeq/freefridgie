# FreeFridgie

Мобільний застосунок (Android / iOS) для студентів: що лежить у холодильнику, коли воно зіпсується
і що з цього приготувати. Продукт додається одним фото (штрихкод + назва + дата),
нагадування приходять локально, рецепти підбирає ШІ з пріоритетом продуктів, що псуються.

## 📲 Завантажити додаток (Android)

**[⬇️ Завантажити FreeFridgie.apk](https://github.com/Qordeq/freefridgie/releases/latest/download/FreeFridgie.apk)**

Посилання постійне й завжди веде на останню версію:
`https://github.com/Qordeq/freefridgie/releases/latest/download/FreeFridgie.apk`

1. Відкрийте посилання на Android-телефоні (Android 7+) — завантажиться `FreeFridgie.apk`.
2. Відкрийте файл і дозвольте браузеру «встановлювати невідомі додатки».
3. Натисніть «Встановити». Якщо Play Protect попередить — «Більше» → «Усе одно встановити».

Усі версії — на сторінці [Releases](https://github.com/Qordeq/freefridgie/releases).

- Дизайн — `design/fridge.html` (відтворено 1:1), логіка — `FreeFridgie_SPEC.md`.
- Рішення щодо розбіжностей і доповнень до дизайну — `docs/DECISIONS.md`.
- Стартова інструкція пакета — `docs/STARTER.md`.

## Стек

Expo SDK 58 · React Native · TypeScript strict · Expo Router · SQLite + Drizzle · zustand + MMKV ·
TanStack Query · i18next (uk/en) · expo-camera (штрихкоди на пристрої) · expo-notifications (локальні) ·
Supabase (анонімний вхід, ліміти, Edge Functions з Gemini; Groq — запасний для рецептів).

Архітектура — feature-based (SPEC §3): `src/app` (тонкі маршрути) → `src/features/*` → `src/entities/*` →
`src/services/*` → `src/shared/*`. Напрям залежностей перевіряє ESLint (`eslint-plugin-boundaries`).

## Безпека ключів

- Застосунок знає **лише** `EXPO_PUBLIC_SUPABASE_URL` і `EXPO_PUBLIC_SUPABASE_ANON_KEY` (файл `.env`, приклад — `.env.example`).
- Ключі Gemini / Groq / service-role живуть **тільки** в `supabase/.env` → `npm run backend:secrets` → Edge Functions.
- `.env` і `supabase/.env` у `.gitignore`. Ніколи не створюйте змінних `EXPO_PUBLIC_GEMINI_*` / `EXPO_PUBLIC_GROQ_*`.

## 1. Встановити залежності

```powershell
npm install
```

## 2. Бекенд (один раз)

Покроково — у [`docs/BACKEND_SETUP.md`](docs/BACKEND_SETUP.md): проєкт Supabase, анонімний вхід,
`npm run backend:link`, `npm run backend:db`, `npm run backend:secrets`, `npm run backend:deploy`,
потім `.env` з URL і anon-ключем. Без бекенду все, крім розпізнавання фото й рецептів, працює офлайн.

## 3. Запуск на телефоні (dev build)

> Покроково для власника: Android — [`docs/ANDROID.md`](docs/ANDROID.md) (безкоштовно),
> iPhone — [`docs/IPHONE.md`](docs/IPHONE.md) (потрібен Apple Developer Program).

Застосунок використовує нативні модулі (MMKV, SQLite, камера), тому Expo Go не підходить — потрібен dev build.

1. Акаунт на <https://expo.dev> (безкоштовний).
2. Вхід і прив'язка проєкту (один раз):
   ```powershell
   npx eas-cli login
   ```
   ```powershell
   npx eas-cli init
   ```
   Конфіг у нас `app.config.ts`, тому `eas init` не допише його сам, а покаже `projectId`:
   додайте його в `app.config.ts` → `extra: { eas: { projectId: '…' } }` (це публічне значення, не секрет).
3. Публічні змінні для збірок у хмарі (`.env` у хмару не потрапляє). Для кожного середовища
   (`development`, `preview`, `production`) — дві команди, значення з вашого `.env`:
   ```powershell
   npx eas-cli env:create --environment development --name EXPO_PUBLIC_SUPABASE_URL --value "https://xxxx.supabase.co" --visibility plaintext
   ```
   ```powershell
   npx eas-cli env:create --environment development --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon key>" --visibility plaintext
   ```
4. Збірка dev-клієнта (≈ 15 хв у черзі EAS), потім відкрийте посилання/QR з консолі на телефоні й встановіть APK:
   ```powershell
   npm run build:dev
   ```
5. Сервер розробки (телефон і комп'ютер в одній Wi-Fi мережі):
   ```powershell
   npx expo start --dev-client
   ```

## Швидкий перегляд на ПК, без телефона

```powershell
npm run phone
```

Відкриється <http://localhost:8082/phone>: застосунок у браузері в рамці телефона, зміни в коді видно одразу після збереження (тексти з `src/shared/i18n` — після F5).
Для входу через Google, нагадувань і остаточної перевірки потрібен телефон або емулятор Android:

```powershell
npm run emulator
```

Команда запускає віртуальний телефон `FreeFridgie` (Android SDK у `C:\Android\Sdk` або `ANDROID_HOME`), ставить
`release/FreeFridgie-preview.apk` і відкриває застосунок. Після нової збірки APK: `npm run emulator -- --reinstall`.
APK для телефонів в емуляторі не запускається: для ПК зберіть окремий — `npx eas-cli build -p android --profile emulator`.

## 4. APK для встановлення / здачі

Повторіть крок 3.3 для `preview`, потім:

```powershell
npm run build:apk
```

EAS дасть посилання на `.apk` — його можна завантажити на будь-який Android-телефон.
Для Google Play — профіль `production` (`npx eas-cli build --platform android --profile production`, AAB).
iOS-збірка потребує платного Apple Developer акаунта (`--platform ios`).

## Перевірки

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

E2E (Maestro, `.maestro/`): потрібні [Maestro CLI](https://maestro.mobile.dev), запущений емулятор або телефон
з установленим `preview`-APK:

```powershell
npm run e2e
```

Сценарії: ручне додавання → «Використано», продукт у «Сповіщеннях», порожній стан рецептів, список покупок.

## Що перевірити на телефоні

1. Онбординг → «Почати» → порожній холодильник.
2. Камера: дозвіл, рамка «Штрихкод знайдено», фото → «Розпізнано» (потрібен бекенд) або «Вручну» без інтернету.
3. Продукт на полиці, перетягування між полицями (довгий тап), екран продукту, «Використано» / кошик.
4. Сповіщення: дозвіл після першого продукту, нагадування о вибраній годині, тап → рецепти з цим продуктом.
5. Рецепти: «Псується: …», ♥, фільтри, «Інші варіанти», екран рецепта, «Приготував», «Додати відсутнє до списку покупок».
6. Профіль: теми, мова, перемикачі, година нагадувань, список покупок.
7. Спільний холодильник: мітка «хто додав» на картках; у профілі — «Лише мої / Усі» для нагадувань і рецептів.

---

## Інтерактивний прототип (index.html)


### Запуск
Просто відкрийте `index.html` у браузері. На комп'ютері застосунок показується в рамці телефона, на телефоні займає весь екран.

### Що вміє
- Сценарій 1: «+» → «Сфотографувати» (імітація розпізнавання) → перевірка даних → «Підтвердити» → продукт на полиці.
- Гілки: збій розпізнавання, «Без камери», ручне додавання, скасування, переповнені полиці, порожній холодильник.
- Полиці й картки (кнопка «Вигляд»), вибір продукту, переміщення ↑ ↓ або тапом на порожній слот, деталі, видалення з підтвердженням.
- Поради: що посунути (прийняти / відхилити), що приготувати (бракує 1–2 інгредієнтів), порада дня.
- Налаштування: світла / темна / авто тема, нагадування, демо-режим розпізнавання, тестове push-сповіщення, скидання даних.
- Стан зберігається в localStorage; якщо сховище недоступне, застосунок працює без збереження.
