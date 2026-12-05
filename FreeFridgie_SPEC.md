# FreeFridgie — технічна специфікація мобільного застосунку

> **Для ШІ-агента, який буде будувати застосунок.**
> Разом із цим файлом ти отримуєш HTML-дизайн застосунку (папка `design/`).
> Порядок роботи і правила щодо дизайну — у `PROMPT.md`.
>
> **Правила пріоритету:**
> 1. **Вигляд екранів** (верстка, кольори, шрифти, іконки, тексти кнопок) → бери з **HTML-дизайну**. Відтворюй його максимально точно у React Native.
> 2. **Логіка, архітектура, дані, ШІ, бекенд** → бери з **цього файлу**.
> 3. Якщо в дизайні є екран, якого немає тут, — реалізуй його в найближчій за змістом фічі. Якщо тут є екран, якого немає в дизайні, — зроби його в тому ж візуальному стилі.
> 4. Якщо щось суперечить або незрозуміло — **спитай людину**, не вигадуй.
> 5. Працюй **поетапно** (розділ 15): після кожного етапу застосунок має запускатися.
> 6. Ніколи не клади секретні ключі (Gemini, Groq, Supabase service role) у код мобільного застосунку.

---

## 1. Продукт

**FreeFridgie** («Холодильник без марнування») — мобільний застосунок для студентів:
облік продуктів удома, контроль термінів придатності, нагадування та рецепти з того, що є.

**Головна ідея:** додати продукт **одним фото** — ШІ сам визначає продукт і дату придатності.

**Персона:** Максим, 19 років, студент, живе в гуртожитку. Хоче витрачати на облік секунди,
не викидати гроші (до 500 грн/міс втрат), знати «що є вдома», перебуваючи в магазині,
і швидко придумати вечерю з наявного.

### 1.1. Межі (MoSCoW)

| Модуль | Пріоритет | Ключова функція |
|---|---|---|
| Інвентар (Головна) | **Must** | Список/полиці продуктів, колірні статуси свіжості, пошук |
| Розумне додавання | **Must** | Фото → штрихкод + назва + дата (ШІ); резервне ручне додавання |
| Сповіщення | **Must** | Локальні push за 48/24 год і в день закінчення терміну |
| Гнучкі рецепти | **Should** | Страви з наявного, допуск 1–2 відсутніх інгредієнтів, пріоритет продуктам, що псуються |
| Список покупок | **Could** | Додавання відсутніх інгредієнтів з рецептів, ручні пункти |
| Аудіо-асистент | **Won't** | Не реалізовувати. Лише лишити місце в архітектурі |

**НЕ входить:** доставка їжі, дієтологія, калорії, соцмережа, розпізнавання вмісту цілої полиці.

---

## 2. Технологічний стек

| Задача | Бібліотека |
|---|---|
| Основа | **Expo** (актуальний SDK) + **TypeScript strict**, development build через **EAS** |
| Навігація | **Expo Router** |
| Локальна БД | **expo-sqlite** + **Drizzle ORM** (`drizzle-orm/expo-sqlite`, `useLiveQuery`, міграції) |
| Серверний стан | **@tanstack/react-query** |
| Клієнтський стан | **zustand** + персист у **react-native-mmkv** |
| Бекенд | **Supabase**: Anonymous Auth + Edge Functions (Deno) + Postgres (лише для лімітів) |
| Клієнт Supabase | `@supabase/supabase-js` + `@react-native-async-storage/async-storage` + `react-native-url-polyfill` |
| ШІ (хмара) | **Google Gemini API** через офіційний SDK **`@google/genai`** (тільки на бекенді) |
| ШІ (запасний, рецепти) | **Groq** (OpenAI-сумісний API, тільки на бекенді), необов'язково |
| Камера + штрихкод | **expo-camera** (`CameraView`, `onBarcodeScanned`, `takePictureAsync`) — розпізнавання штрихкоду на пристрої (ML Kit на Android / Apple Vision на iOS), **без ключів і без інтернету** |
| Обробка фото | **expo-image-manipulator** (стиснення до 1024 px, JPEG 0.7, base64) |
| Сповіщення | **expo-notifications** (тільки локальні) |
| Мережа | **@react-native-community/netinfo** |
| Форми | **react-hook-form** + **zod** |
| Дати | **date-fns** (+ локаль `uk`) |
| Вибір дати («барабан») | **@react-native-community/datetimepicker** |
| Списки | **@shopify/flash-list** |
| Нижні панелі | **@gorhom/bottom-sheet** |
| Тости | **sonner-native** (або **burnt**) |
| Стилі | `StyleSheet` + власні токени теми з HTML-дизайну (кольори, відступи, радіуси, шрифти) |
| i18n | **i18next** + **react-i18next** (мова за замовчуванням `uk`, також `en`) |
| Якість | ESLint + Prettier + **eslint-plugin-boundaries**, **Jest** + **@testing-library/react-native**, **Maestro** (E2E) |

---

## 3. Архітектура

### 3.1. Принципи

1. **Offline-first.** Локальна SQLite — єдине джерело правди для інвентарю. Інвентар, пошук,
   сповіщення й ручне додавання працюють без інтернету. Мережа потрібна лише для ШІ.
2. **Feature-based структура.** Кожен модуль з табл. 1.1 — окрема папка в `src/features`.
3. **Правило залежностей:** `app → features → entities → services → shared`.
   Фічі **не імпортують одна одну напряму**, лише через публічний `index.ts` іншої фічі
   або через `entities`. Перевіряється `eslint-plugin-boundaries`.
4. **Чиста доменна логіка** (свіжість, перевірка дат, EAN-13, валідація рецептів) —
   чисті функції без React, покриті unit-тестами.
5. **Постачальники ШІ за інтерфейсами** (`ProductRecognizer`, `RecipeProvider`) — замінювані.
6. **Секрети тільки на бекенді.** Застосунок знає лише публічні `SUPABASE_URL` і `SUPABASE_ANON_KEY`.
7. **Дата придатності** зберігається як рядок `YYYY-MM-DD` (без часу й часового поясу).
   Статус свіжості **обчислюється**, не зберігається.

### 3.2. Структура папок

```
freefridgie/
├── src/
│   ├── app/                              # ТІЛЬКИ маршрути Expo Router (тонкі файли)
│   │   ├── _layout.tsx                   # провайдери: DB, Query, Theme, i18n, Auth, Toasts
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx               # нижні вкладки
│   │   │   ├── index.tsx                 # → features/inventory   InventoryScreen
│   │   │   ├── recipes.tsx               # → features/recipes     RecipesScreen
│   │   │   ├── shopping.tsx              # → features/shopping-list (feature flag)
│   │   │   └── settings.tsx              # → features/settings
│   │   ├── add/                          # модальний стек «Розумне додавання»
│   │   │   ├── _layout.tsx
│   │   │   ├── camera.tsx                # CameraScreen (режими: product | date)
│   │   │   ├── review.tsx                # ReviewScreen («Перевірка даних»)
│   │   │   └── manual.tsx                # ManualAddScreen
│   │   ├── product/[id].tsx              # деталі / редагування продукту
│   │   └── recipe/[id].tsx               # деталі рецепта
│   │
│   ├── features/
│   │   ├── inventory/
│   │   │   ├── screens/  components/  hooks/
│   │   │   └── index.ts
│   │   ├── smart-add/
│   │   │   ├── screens/  components/
│   │   │   ├── model/addFlowStore.ts     # автомат станів процесу додавання
│   │   │   ├── services/productRecognizer.ts
│   │   │   └── index.ts
│   │   ├── notifications/
│   │   │   ├── syncReminders.ts
│   │   │   └── index.ts
│   │   ├── recipes/
│   │   │   ├── screens/  components/  hooks/
│   │   │   ├── services/recipeProvider.ts
│   │   │   └── index.ts
│   │   ├── shopping-list/                # Could have
│   │   └── settings/
│   │
│   ├── entities/
│   │   ├── product/
│   │   │   ├── model/types.ts
│   │   │   ├── model/freshness.ts        # getFreshness, daysLeft
│   │   │   ├── repository/productRepository.ts
│   │   │   └── ui/ProductCard.tsx  FreshnessBadge.tsx
│   │   └── recipe/
│   │       └── model/types.ts
│   │
│   ├── services/
│   │   ├── db/client.ts  schema.ts  migrations/
│   │   ├── supabase/client.ts            # клієнт + анонімний вхід
│   │   ├── api/openFoodFacts.ts          # (використовується на бекенді, див. розд. 8)
│   │   ├── notifications/notifier.ts     # обгортка над expo-notifications
│   │   ├── permissions/permissions.ts    # камера + сповіщення
│   │   └── network/useIsOnline.ts
│   │
│   └── shared/
│       ├── ui/                           # Button, Screen, EmptyState, ErrorState, Loader, ...
│       ├── theme/                        # токени з HTML-дизайну
│       ├── i18n/uk.json  en.json
│       ├── lib/barcode.ts  dates.ts  validateExpiry.ts
│       └── config/env.ts  featureFlags.ts
│
├── supabase/
│   ├── migrations/                       # таблиця лімітів
│   └── functions/
│       ├── _shared/gemini.ts  limits.ts  cors.ts
│       ├── scan-product/index.ts
│       └── suggest-recipes/index.ts
│
├── e2e/                                  # Maestro
├── app.config.ts
├── drizzle.config.ts
├── eas.json
└── .env.example
```

Файли в `src/app` мають бути тонкими:

```tsx
// src/app/(tabs)/index.tsx
export { InventoryScreen as default } from '@/features/inventory';
```

Аліас імпорту: `@/` → `src/`.

---

## 4. Модель даних (локальна SQLite, Drizzle)

```ts
// src/services/db/schema.ts
export const products = sqliteTable('products', {
  id:          text('id').primaryKey(),                 // uuid
  name:        text('name').notNull(),
  category:    text('category').notNull().default('other'),
  barcode:     text('barcode'),                         // EAN-13 або null
  expiresOn:   text('expires_on').notNull(),            // 'YYYY-MM-DD'
  expiryKind:  text('expiry_kind'),                     // 'printed' | 'calculated' | 'month_only' | 'manual'
  quantity:    integer('quantity').notNull().default(1),
  status:      text('status').notNull().default('active'), // 'active' | 'consumed' | 'discarded'
  source:      text('source'),                          // 'openfoodfacts' | 'web' | 'photo' | 'manual' | 'local'
  addedAt:     text('added_at').notNull(),              // ISO datetime
  closedAt:    text('closed_at'),                       // коли з'їли / викинули
});

export const shoppingItems = sqliteTable('shopping_items', {
  id:        text('id').primaryKey(),
  name:      text('name').notNull(),
  done:      integer('done', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});
```

**Категорії** (фіксований список, ключі англійською, підписи через i18n):
`dairy` (молочка), `meat` (м'ясо/риба), `vegetables`, `fruits`, `bakery`, `drinks`, `grocery` (бакалія), `frozen`, `ready` (готова їжа), `other`.

**Налаштування** (zustand + MMKV):

```ts
type Settings = {
  pantry: string[];            // базові продукти, за замовч.: ['сіль','перець','олія','цукор','борошно','вода']
  reminderOffsets: number[];   // дні до кінця терміну, за замовч.: [2, 1, 0]
  reminderHour: number;        // за замовч.: 9 (09:00)
  maxMissing: 0 | 1 | 2;       // за замовч.: 2
  maxTimeMinutes: number;      // за замовч.: 30
};
```

**Кеш рецептів** — MMKV: `recipes:<cacheKey>` → JSON (див. розд. 10.5).

---

## 5. Доменна логіка (чисті функції + тести)

### 5.1. Свіжість

```ts
// src/entities/product/model/freshness.ts
export type Freshness = 'expired' | 'critical' | 'soon' | 'fresh';

export function daysLeft(expiresOn: string, today = new Date()): number {
  return differenceInCalendarDays(parseISO(expiresOn), startOfDay(today));
}

export function getFreshness(expiresOn: string, today = new Date()): Freshness {
  const d = daysLeft(expiresOn, today);
  if (d < 0) return 'expired';     // прострочено
  if (d <= 1) return 'critical';   // сьогодні / завтра
  if (d <= 3) return 'soon';       // 2–3 дні
  return 'fresh';
}
```

Кольори статусів — з HTML-дизайну. **Обов'язково** поруч із кольором показувати текст
(«Завтра», «2 дні», «Прострочено») та/або іконку — доступність не лише через колір.

### 5.2. Перевірка дати від ШІ

```ts
// src/shared/lib/validateExpiry.ts
export type ExpiryCheck = 'ok' | 'suspicious' | 'missing';

export function validateExpiry(expiresOn: string | null, today = new Date()): ExpiryCheck {
  if (!expiresOn || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return 'missing';
  const date = parseISO(expiresOn);
  if (!isValid(date)) return 'missing';
  const d = differenceInCalendarDays(date, today);
  if (d < -30) return 'suspicious';        // ймовірно, це дата виготовлення
  if (d > 365 * 5) return 'suspicious';    // ймовірно, помилка
  return 'ok';
}
```

### 5.3. Контрольна цифра EAN-13

```ts
// src/shared/lib/barcode.ts
export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const sum = digits.slice(0, 12).reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === digits[12];
}

/** EAN-8 / UPC-A теж допустимі; UPC-A (12 цифр) нормалізувати до EAN-13 додаванням '0' спереду. */
export function normalizeBarcode(raw: string): string | null { /* ... */ }
```

Перевіряти й ту реалізацію, що приходить з камери, і ту, що повертає ШІ.

### 5.4. Unit-тести (обов'язкові)

- `getFreshness`: межі −1, 0, 1, 2, 3, 4 дні.
- `validateExpiry`: null, сміття, −31 день, сьогодні, +6 років.
- `isValidEan13`: валідні українські коди (префікс 482), помилка в одній цифрі.
- `validateRecipes` (розд. 10.4): вигаданий id, забагато `missing`, сортування.
- `syncReminders` (розд. 9): ліміт 60, минулі дати не плануються.

---

## 6. Екрани та навігація

| Маршрут | Екран | Зміст |
|---|---|---|
| `(tabs)/index` | **Інвентар** | Візуалізація полиць / список (як у дизайні), статуси свіжості, **пошук за назвою** (сценарій «я в магазині — чи є це вдома?»), фільтр за категорією, сортування за терміном. Велика кнопка **«Камера» / «+»** → `add/camera`. Порожній стан: «Холодильник порожній — сфотографуйте перший продукт». |
| `product/[id]` | **Продукт** | Редагування назви, категорії, дати, кількості. Кнопки «З'їв» (`consumed`) і «Викинув» (`discarded`), «Видалити». |
| `add/camera` | **Камера** | Режим `product`: живий пошук штрихкоду (рамка «Штрихкод знайдено ✓»), кнопка «Сфотографувати», хрестик «Скасувати», посилання «Ввести вручну». Режим `date`: підказка «Сфотографуйте місце з датою». |
| `add/review` | **Перевірка даних** | Картка: назва, категорія, дата (з `rawText`: «На пакуванні: ВЖ 25.12.26»), кількість. Підозрілі поля підсвічені. «Зберегти». |
| `add/manual` | **Ручне додавання** | Форма: назва (з підказками з історії), категорія, дата («барабан»), кількість. Якщо є штрихкод — підставити. |
| `(tabs)/recipes` | **Рецепти** | Картки 3–5 рецептів; бейдж «Рятує: сир (завтра)»; «Бракує: …». Кнопка «Інші варіанти». Фільтр часу. |
| `recipe/[id]` | **Рецепт** | Інгредієнти (є / базові / бракує), кроки. «Приготував» → позначити використані продукти. «Додати відсутнє до списку покупок». |
| `(tabs)/shopping` | **Список покупок** | (feature flag `shoppingList`). Пункти з чекбоксами, додавання вручну. |
| `(tabs)/settings` | **Налаштування** | Базові продукти (pantry), час і дні нагадувань, maxMissing, мова, дозвіл на сповіщення. Посилання «Дані про продукти: Open Food Facts». |

**Тост після збереження:** «Продукт успішно додано!» → повернення на Головну.

Deep link зі сповіщення: `freefridgie://recipes?focus=<productId>` → рецепти, де цей продукт першим.

---

## 7. «Розумне додавання» — детально

### 7.1. Автомат станів

Реалізувати як zustand-store з дискримінованим union (або `useReducer`):

```ts
type AddFlowState =
  | { step: 'idle' }
  | { step: 'permissionDenied' }
  | { step: 'capturing'; mode: 'product' | 'date'; barcode?: string }
  | { step: 'analyzing'; barcode?: string }
  | { step: 'needDatePhoto'; draft: ProductDraft }      // назву знайдено, дату ні
  | { step: 'review'; draft: ProductDraft }
  | { step: 'offline'; draft: Partial<ProductDraft> }   // → ручне додавання
  | { step: 'error'; message: string; draft?: Partial<ProductDraft> }
  | { step: 'saved' }
  | { step: 'cancelled' };

type ProductDraft = {
  name: string | null;
  category: Category | null;
  barcode: string | null;
  expiresOn: string | null;
  expiryRawText: string | null;
  expiryKind: ExpiryKind | null;
  expiryCheck: ExpiryCheck;
  confidence: number | null;
  source: ProductSource | null;
  quantity: number;
};
```

### 7.2. Основний сценарій (happy path)

1. Головна → «Камера». Перевірити дозвіл на камеру.
2. `CameraView` з `barcodeScannerSettings: { barcodeTypes: ['ean13','ean8','upc_a','upc_e','qr'] }`.
   При `onBarcodeScanned` — нормалізувати, перевірити EAN-13, запам'ятати в стані, показати «Штрихкод знайдено ✓» (без автоматичного фото).
3. Користувач натискає «Сфотографувати» → `takePictureAsync` → `ImageManipulator`: ширина 1024, JPEG 0.7, base64.
4. **Локальна перевірка:** якщо `barcode` уже є в `products` (будь-який статус) — взяти назву й категорію з останнього запису (`source: 'local'`), на бекенд просити **лише дату**.
5. Перевірити мережу. Offline → розд. 7.3.
6. `supabase.functions.invoke('scan-product', { body: { imageBase64, barcode, knownName } })`. Показати екран завантаження «Шукаю продукт і дату…».
7. Результат:
   - є назва і дата → `review`;
   - є назва, немає дати → `needDatePhoto` → камера в режимі `date` → `scan-product` з `mode: 'date_only'` → `review` (якщо знову немає дати — `review` з порожньою датою і відкритим «барабаном»);
   - немає назви → `review` з порожньою назвою, фокус на полі назви, підказка «Не вдалося визначити продукт — введіть назву» (назву з'являться підказки з історії).
8. «Зберегти» → `productRepository.create()` → `syncReminders()` → тост → Головна.

### 7.3. Альтернативні гілки (з User Flow звіту)

| Стан | Умова | Реакція |
|---|---|---|
| ШІ не знайшов дату | `expiresOn = null` | Спершу запросити фото місця з датою; якщо й там немає — порожнє поле, користувач обирає дату на «барабані» → «Перевірка даних». |
| Offline | Немає мережі | Тост «Немає зв'язку» → **автоматичний перехід на «Ручне додавання»**. Якщо штрихкод уже зчитано і він є в локальній історії — підставити назву й категорію. |
| Немає доступу до камери | Дозвіл не надано | Екран-пояснення «Камера потрібна, щоб додавати продукти одним фото» + кнопки «Відкрити налаштування» і «Ввести вручну». |
| Cancelled | Хрестик | Скинути стан, повернутися на Головну. |
| Помилка сервера / ліміт | 4xx/5xx/429 | Тост «Не вдалося розпізнати, спробуйте ще раз або введіть вручну» + кнопки «Повторити» / «Вручну». Чернетку не губити. |

### 7.4. Інтерфейс на клієнті

```ts
// src/features/smart-add/services/productRecognizer.ts
export interface ProductRecognizer {
  scan(input: { imageBase64: string; barcode?: string; knownName?: string; mode: 'full' | 'date_only' })
    : Promise<ScanResult>;
}

export type ScanResult = {
  name: string | null;
  category: Category | null;
  barcode: string | null;
  expiresOn: string | null;
  expiryRawText: string | null;
  expiryKind: 'printed' | 'calculated' | 'month_only' | null;
  confidence: number | null;
  source: 'openfoodfacts' | 'web' | 'photo' | 'local' | null;
};
// Реалізація: SupabaseProductRecognizer → supabase.functions.invoke('scan-product')
```

На екрані «Перевірка даних»: якщо `expiryCheck !== 'ok'` або `confidence < 0.7` — підсвітити дату й показати «Перевірте дату».

---

## 8. Бекенд (Supabase)

### 8.1. Автентифікація

- При першому запуску: `supabase.auth.signInAnonymously()` (сесія зберігається в AsyncStorage). Користувач нічого не вводить.
- В Supabase Dashboard увімкнути **Anonymous Sign-Ins**.
- Edge Functions перевіряють JWT (за замовчуванням) і беруть `user.id` для лімітів.

### 8.2. Ліміти використання

```sql
-- supabase/migrations/0001_usage.sql
create table public.ai_usage (
  user_id  uuid not null,
  day      date not null default current_date,
  scans    int  not null default 0,
  recipes  int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;  -- доступ лише через service role у функціях
```

Ліміти (env): `MAX_SCANS_PER_DAY=30`, `MAX_RECIPES_PER_DAY=15`. Перевищення → HTTP 429 з повідомленням для тосту.

### 8.3. Секрети (тільки в Supabase, не в застосунку)

> **Ключ Gemini уже надано:** файл `supabase/.env` поруч із цією специфікацією містить
> робочий `GEMINI_API_KEY` та інші значення нижче. Використовуй цей файл як є:
> - завантаж його командою `supabase secrets set --env-file supabase/.env`;
> - у коді Edge Functions читай ключ лише через `Deno.env.get('GEMINI_API_KEY')`;
> - **не копіюй значення ключа** в жоден інший файл, код застосунку, тести чи логи;
> - переконайся, що `supabase/.env` є в `.gitignore` (вже додано).

```
GEMINI_API_KEY=...
GEMINI_SCAN_MODEL=gemini-2.5-flash          # перевірити актуальну назву в AI Studio
GEMINI_RECIPES_MODEL=gemini-2.5-flash-lite  # перевірити актуальну назву в AI Studio
GROQ_API_KEY=...                            # необов'язково
GROQ_RECIPES_MODEL=...                      # необов'язково, модель з консолі Groq
MAX_SCANS_PER_DAY=30
MAX_RECIPES_PER_DAY=15
```

Задати командою `supabase secrets set --env-file supabase/.env` (файл не комітити).

### 8.4. Функція `scan-product`

**Вхід:** `{ imageBase64: string; barcode?: string; knownName?: string; mode: 'full' | 'date_only' }`
**Вихід:** `ScanResult` (розд. 7.4)

**Алгоритм:**

```
1. Перевірити ліміт (scans). Інкрементувати.
2. Якщо barcode передано — перевірити isValidEan13 (для 13 цифр); невалідний → вважати, що штрихкоду немає.
3. Визначення НАЗВИ (лише якщо mode = 'full' і knownName не передано):
   a. barcode є → Open Food Facts.
   b. не знайдено → Gemini + Google Search за номером штрихкоду (запит B).
4. Визначення ДАТИ (завжди) → Gemini з фото (запит A).
   Запит A і запит B виконувати ПАРАЛЕЛЬНО (Promise.all).
   Якщо штрихкоду немає — запит A також повертає назву/категорію з фото і цифри під штрихкодом.
5. Якщо з фото прочитано цифри штрихкоду і вони проходять isValidEan13, а назви досі немає —
   спробувати Open Food Facts за ними.
6. Зібрати результат: name = OFF ?? web(з джерелами) ?? photo ?? null.
7. Повернути ScanResult. На бекенді також виконати validateExpiry для логування.
```

> Пошук Google (grounding) і JSON-схема відповіді виконуються **окремими запитами** (A і B),
> бо не всі моделі підтримують їх разом. Запит B повертає JSON текстом — розбирати його кодом
> з `try/catch`; якщо не розібрався — вважати, що назви не знайдено.

**Open Food Facts:**

```ts
// GET https://world.openfoodfacts.org/api/v2/product/{barcode}.json?fields=product_name,product_name_uk,brands,categories_tags
// Обов'язково заголовок User-Agent: 'FreeFridgie/1.0 (student project)'
// status === 1 → name = product_name_uk || product_name (+ brands)
// Категорію мапити з categories_tags (en:dairies → dairy тощо), інакше — 'other'.
// Таймаут 3 с; помилка = «не знайдено».
```

**Запит A — фото (дата + за потреби назва):**

```ts
import { GoogleGenAI, Type } from 'npm:@google/genai';
const ai = new GoogleGenAI({ apiKey: Deno.env.get('GEMINI_API_KEY')! });

const res = await ai.models.generateContent({
  model: Deno.env.get('GEMINI_SCAN_MODEL')!,
  contents: [{ role: 'user', parts: [
    { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } },
    { text: PHOTO_PROMPT(todayISO, needName) },
  ]}],
  config: {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        expiresOn:     { type: Type.STRING, nullable: true },
        expiryRawText: { type: Type.STRING, nullable: true },
        expiryKind:    { type: Type.STRING, nullable: true, enum: ['printed','calculated','month_only'] },
        confidence:    { type: Type.NUMBER },
        name:          { type: Type.STRING, nullable: true },
        category:      { type: Type.STRING, nullable: true },
        barcodeDigits: { type: Type.STRING, nullable: true },
      },
      required: ['expiresOn', 'confidence'],
    },
    temperature: 0,
  },
});
const data = JSON.parse(res.text ?? '{}');
```

`PHOTO_PROMPT`:

```
Сьогодні {todayISO}. На фото — пакування харчового продукту (ймовірно, український ринок).

ДАТА ПРИДАТНОСТІ (обов'язково):
- Шукай по ВСЬОМУ пакуванню: збоку, на шві, на кришці, витиснену, дрібним шрифтом.
- Позначення: "вжити до", "придатний до", "ВЖ", "кінцевий термін", "best before", "use by", "EXP", "BB".
- Якщо є лише дата виготовлення + термін зберігання ("зберігати 30 діб") — обчисли кінцеву дату, expiryKind = "calculated".
- Якщо вказано лише місяць і рік — візьми останній день місяця, expiryKind = "month_only".
- НЕ плутай дату виготовлення з датою "вжити до".
- Дворічний рік "26" означає 2026.
- Якщо дати не видно або вона нечитабельна — expiresOn = null. НЕ ВГАДУЙ.
- expiresOn у форматі YYYY-MM-DD. expiryRawText — текст дати точно як на пакуванні.
- confidence — твоя впевненість у даті від 0 до 1.

{якщо needName:}
НАЗВА:
- name — коротка назва українською: бренд + тип ("Йогурт Галичина 2.2%"). Шукай у назві, складі, тексті виробника. Якщо неможливо визначити — null.
- category — одна з: dairy, meat, vegetables, fruits, bakery, drinks, grocery, frozen, ready, other.
- barcodeDigits — цифри під штрихкодом, якщо видно (лише цифри), інакше null.
```

**Запит B — пошук назви в інтернеті за штрихкодом:**

```ts
const res = await ai.models.generateContent({
  model: Deno.env.get('GEMINI_SCAN_MODEL')!,
  contents: `Знайди в інтернеті, який харчовий продукт має штрихкод ${barcode} (ймовірно, український ринок,
шукай на сайтах магазинів). Відповідай ЛИШЕ JSON без markdown:
{"name": "коротка назва українською: бренд + тип" | null, "category": "dairy|meat|vegetables|fruits|bakery|drinks|grocery|frozen|ready|other" | null}
Якщо не знайшов точного збігу за цим штрихкодом — {"name": null, "category": null}. НЕ ВГАДУЙ.`,
  config: { tools: [{ googleSearch: {} }], temperature: 0 },
});
const sources = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
// Довіряти назві ЛИШЕ якщо sources.length > 0
```

### 8.5. Функція `suggest-recipes`

**Вхід:**

```ts
{
  products: { id: string; name: string; daysLeft: number }[];  // лише status = 'active', не прострочені
  pantry: string[];
  maxMissing: number;
  maxTimeMinutes: number;
  exclude?: string[];        // назви вже показаних рецептів («Інші варіанти»)
}
```

**Алгоритм:** перевірити ліміт → Gemini (`GEMINI_RECIPES_MODEL`, JSON-схема) → при 429/5xx — Groq (якщо налаштовано) → `validateRecipes` → відповідь.

**Промпт:**

```
Ти помічник студента, який хоче не викидати їжу. Запропонуй до 4 простих страв із продуктів користувача.

Правила:
- ПРІОРИТЕТ: продукти з найменшим daysLeft. Кожна страва має використати хоча б один продукт з daysLeft <= 3, якщо такі є.
- Продукти зі списку pantry можна використовувати без обмежень.
- Дозволено, щоб бракувало не більше {maxMissing} інгредієнтів — вкажи їх у "missing". Краще 0 відсутніх, ніж 2.
- До {maxTimeMinutes} хвилин, звичайне обладнання гуртожитку (плита, сковорідка, каструля, мікрохвильовка).
- Посилайся на продукти користувача ТІЛЬКИ через їхні id у usesProductIds.
- Не повторюй страви: {exclude}.
- Мова: українська. Кроки — короткі, 3–8 кроків.

Продукти: {products JSON}
Базові продукти (pantry): {pantry JSON}
```

**Схема відповіді:**

```ts
{
  recipes: [{
    title: string;
    usesProductIds: string[];
    usesPantry: string[];
    missing: string[];
    timeMinutes: number;
    servings: number;
    steps: string[];
  }]
}
```

---

## 9. Сповіщення (локальні)

- Запит дозволу — **не при першому запуску**, а після першого збереженого продукту
  («Нагадати, коли йогурт буде псуватися?»).
- Функція `syncReminders()` — **ідемпотентна**, викликається:
  після будь-якої зміни інвентарю, при старті застосунку і при поверненні в foreground.

```ts
// src/features/notifications/syncReminders.ts
export async function syncReminders(products: Product[], settings: Settings, now = new Date()) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const candidates = products
    .filter(p => p.status === 'active')
    .flatMap(p => settings.reminderOffsets.map(offset => ({
      product: p, offset,
      at: setHours(startOfDay(subDays(parseISO(p.expiresOn), offset)), settings.reminderHour),
    })))
    .filter(x => isAfter(x.at, now))
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 60);                        // iOS: максимум 64 заплановані локальні сповіщення

  // Кілька продуктів на одну дату/годину → ОДНЕ сповіщення-дайджест:
  // "Завтра псуються: сир, молоко і ще 1" ; дані: { url: 'freefridgie://recipes?focus=<id найближчого>' }
  ...
}
```

Тексти:
- offset 2: «{name} зіпсується через 2 дні — подивіться рецепти»
- offset 1: «{name} псується завтра»
- offset 0: «Сьогодні останній день для {name}»

Android: створити канал `expiry` з важливістю HIGH.

---

## 10. Рецепти — детально

### 10.1. Клієнтський інтерфейс

```ts
export interface RecipeProvider {
  suggest(input: RecipeRequest): Promise<Recipe[]>;
}
// SupabaseRecipeProvider → supabase.functions.invoke('suggest-recipes')
```

### 10.2. Коли генерувати

- При відкритті вкладки «Рецепти», якщо немає кешу для поточного складу.
- Кнопка «Інші варіанти» → новий запит з `exclude`.
- Deep link `?focus=<productId>` → сортувати так, щоб рецепти з цим продуктом були першими.
- Якщо активних продуктів < 2 → порожній стан «Додайте ще продукти, щоб отримати рецепти».
- Offline → показати останній кеш з позначкою «Збережені рецепти», інакше — «Немає зв'язку».

### 10.3. Дії

- **«Приготував»** → bottom-sheet зі списком використаних продуктів (галочки) → обрані отримують `status = 'consumed'` → `syncReminders()`.
- **«Додати до списку покупок»** біля `missing` → `shopping_items` (якщо фіча увімкнена).

### 10.4. Валідація (бекенд, і повторно на клієнті)

```ts
export function validateRecipes(recipes: Recipe[], products: { id: string; daysLeft: number }[], maxMissing: number) {
  const byId = new Map(products.map(p => [p.id, p]));
  const minDays = (r: Recipe) => Math.min(...r.usesProductIds.map(id => byId.get(id)!.daysLeft));
  return recipes
    .filter(r => r.usesProductIds.length > 0 && r.usesProductIds.every(id => byId.has(id)))
    .filter(r => r.missing.length <= maxMissing)
    .sort((a, b) => minDays(a) - minDays(b) || a.missing.length - b.missing.length)
    .map(r => ({ ...r, id: hash(r.title) }));
}
```

### 10.5. Кеш

```ts
const cacheKey = hash(activeProducts.map(p => `${p.id}:${daysLeft(p.expiresOn)}`).sort().join('|')
  + `|${settings.maxMissing}|${settings.maxTimeMinutes}`);
// MMKV: recipes:<cacheKey>; зберігати останні 5 ключів
```

У TanStack Query: `queryKey: ['recipes', cacheKey]`, `staleTime: Infinity`, `initialData` з MMKV.

---

## 11. Загальні вимоги до UI

- Кожен екран зі завантаженням даних має стани: **loading / empty / error / content** (компоненти з `shared/ui`).
- Усі тексти — через i18n (`uk.json`), жодних рядків у JSX.
- Мінімальна зона дотику 44×44, `accessibilityLabel` для іконок-кнопок.
- Свіжість — колір + текст/іконка.
- Дати показувати людською мовою: «Завтра», «Через 3 дні», «25 грудня».
- Тема (кольори, шрифти, радіуси, тіні) — токени, витягнуті з HTML-дизайну, у `shared/theme`.

---

## 12. Змінні середовища застосунку

```bash
# .env (у застосунку — ТІЛЬКИ публічні значення)
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

**Ніколи** не створювати `EXPO_PUBLIC_GEMINI_*` чи `EXPO_PUBLIC_GROQ_*` — усе з префіксом
`EXPO_PUBLIC_` потрапляє в застосунок і може бути витягнуте.

Feature flags (`shared/config/featureFlags.ts`):

```ts
export const featureFlags = { shoppingList: true, recipes: true, audioAssistant: false };
```

---

## 13. Ключі та сервіси — як отримати

### 13.1. Gemini API key (Google AI Studio)

1. Відкрити **https://aistudio.google.com** і увійти Google-акаунтом.
2. Зліва внизу натиснути **«Get API key»** (або перейти на https://aistudio.google.com/apikey).
3. **«Create API key»** → обрати або створити Google Cloud проєкт → кнопкою **«Copy key»** скопіювати значення поля **API Key** (може починатися з `AIza...` або `AQ.`; обидва формати робочі). Project name / Project number не потрібні.
4. **Не вмикати білінг** (не прив'язувати картку), щоб залишитися на безкоштовному тарифі.
5. Ключ покласти **лише** в секрети Supabase: `GEMINI_API_KEY` (розд. 8.3).
6. Актуальні ліміти й назви моделей — на сторінці тарифів Gemini API та в AI Studio.
   Перед кодом варто перевірити промпти з розд. 8.4 прямо в AI Studio на 5–10 фото справжніх пакувань.
7. На безкоштовному тарифі Google може використовувати запити для покращення моделей —
   не надсилати персональних даних (фото продуктів — нормально).

### 13.2. Розпізнавання штрихкоду на телефоні («маленька нейронка»)

- Виконується моделями, вбудованими в систему: **Google ML Kit** на Android і **Apple Vision** на iOS.
- Підключається автоматично через `expo-camera` (`onBarcodeScanned`).
- **Ключ не потрібен, реєстрація не потрібна, інтернет не потрібен, безкоштовно без лімітів.**
- Потрібен лише дозвіл на камеру (`expo-camera` плагін в `app.config.ts` з текстом пояснення українською).

### 13.3. Supabase

1. https://supabase.com → створити проєкт (безкоштовний план).
2. **Project Settings → API**: скопіювати `Project URL` і `anon public` key → у `.env` застосунку.
3. **Authentication → Sign In / Providers**: увімкнути **Anonymous Sign-Ins**.
4. Встановити Supabase CLI, `supabase link`, `supabase db push` (міграції), `supabase secrets set ...`, `supabase functions deploy scan-product suggest-recipes`.

### 13.4. Groq (необов'язково, запасний для рецептів)

1. https://console.groq.com → увійти → **API Keys** → **Create API Key**.
2. Ключ → секрет Supabase `GROQ_API_KEY`; модель обрати в консолі → `GROQ_RECIPES_MODEL`.
3. Groq OpenAI-сумісний: базова адреса `https://api.groq.com/openai/v1`.
4. Для сканування Groq **не використовувати** (немає вебпошуку, мало моделей для фото).

### 13.5. Open Food Facts

- Ключ не потрібен. Обов'язковий власний заголовок `User-Agent`.
- У налаштуваннях застосунку вказати атрибуцію: «Дані про продукти: Open Food Facts (ODbL)».

---

## 14. Тестування

- **Unit (Jest):** усе з розд. 5.4 + маппер категорій OFF + розбір відповіді запиту B.
- **Компоненти (RNTL):** ReviewScreen (підсвітка підозрілої дати), InventoryScreen (порожній стан, пошук).
- **E2E (Maestro):**
  1. Ручне додавання → продукт з'являється на Головній з правильним статусом.
  2. Відмова в доступі до камери → екран пояснення → «Ввести вручну».
  3. Offline у камері → автоматичний перехід на ручне додавання.
  4. «Приготував» у рецепті → продукт зникає з інвентарю.
- Сканування з ШІ тестувати вручну на реальних пакуваннях; моки `ProductRecognizer` для автотестів.

---

## 15. План реалізації (етапи)

Після кожного етапу: застосунок запускається, `tsc`, `eslint` і тести проходять.

| # | Етап | Готово, коли |
|---|---|---|
| 1 | **Каркас:** Expo + TS strict + Expo Router + ESLint boundaries + тема з HTML + i18n + `shared/ui` | Вкладки відкриваються, стилі відповідають дизайну |
| 2 | **БД і продукт:** Drizzle-схема, міграції, `productRepository`, `freshness` + тести | CRUD працює, тести зелені |
| 3 | **Інвентар + ручне додавання + екран продукту** | Можна додати/редагувати/з'їсти продукт без інтернету |
| 4 | **Сповіщення:** `syncReminders`, дозвіл, deep link | Тестове сповіщення приходить у потрібний час |
| 5 | **Камера на пристрої:** `expo-camera`, штрихкод, дозволи, автомат станів, offline-гілка | Штрихкод зчитується; гілки з табл. 7.3 працюють |
| 6 | **Бекенд:** Supabase, анонімний вхід, ліміти, `scan-product` (OFF + Gemini A/B) | Фото справжнього пакування → «Перевірка даних» з назвою і датою |
| 7 | **Рецепти:** `suggest-recipes`, кеш, «Приготував», «Інші варіанти» | Рецепти з пріоритетом продуктів, що псуються |
| 8 | **Список покупок** (Could) | Відсутні інгредієнти додаються зі сторінки рецепта |
| 9 | **Полірування:** доступність, порожні стани, E2E, іконка/сплеш, EAS build | APK/IPA збирається через EAS |

---

## 16. Чого НЕ робити

- Не класти ключі Gemini/Groq у застосунок.
- Не тренувати власні моделі; не зберігати фото на сервері (лише обробити й забути).
- Не створювати власну серверну базу продуктів (назви беруться з OFF / вебпошуку / локальної історії).
- Не дублювати інвентар у zustand — читати з SQLite через `useLiveQuery`.
- Не зберігати статус свіжості в БД.
- Не реалізовувати аудіо-асистента, калорії, доставку, соцмережу.
- Не робити автоматичне фото при знаходженні штрихкоду — фото робить користувач.
