# Підключення бекенду (Supabase) — кроки власника

Ці кроки потребують вашого облікового запису, тож їх робите ви. Команди — у PowerShell у папці проєкту.
Ключ Gemini вже лежить у `supabase/.env` — його **нікуди не копіюйте**, він потрапляє в Supabase лише командою з кроку 5.

## 1. Проєкт Supabase
1. Зайдіть на https://supabase.com → **Sign in** (можна через GitHub).
2. **New project** → назва `freefridgie`, регіон **Central EU (Frankfurt)**, придумайте пароль бази (збережіть у менеджері паролів).
3. Дочекайтеся, поки проєкт створиться (1–2 хв).

## 2. Анонімний вхід
Dashboard → **Authentication** → **Sign In / Providers** → увімкніть **Allow anonymous sign-ins** → **Save**.

## 3. Вхід у CLI
```powershell
npx supabase login
```
Відкриється браузер — підтвердьте вхід.

## 4. Прив'язати папку до проєкту
```powershell
npm run backend:link
```
Оберіть проєкт `freefridgie` зі списку (або вкажіть `--project-ref`, він є в адресі Dashboard). Може попросити пароль бази з кроку 1.

## 5. Таблиця лімітів, секрети, функція
```powershell
npm run backend:db
```
```powershell
npm run backend:secrets
```
```powershell
npm run backend:deploy
```

## 6. Публічні ключі для застосунку
Dashboard → **Project Settings** → **API Keys**. Скопіюйте `.env.example` у `.env` і впишіть:
- `EXPO_PUBLIC_SUPABASE_URL` — Project URL (`https://….supabase.co`);
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` — ключ **anon / publishable** (НЕ service_role / secret).

Після зміни `.env` перезапустіть `npx expo start`.

## Перевірка
Камера → сфотографуйте пакування → має відкритися «Розпізнано» з назвою й датою.
Логи функції: Dashboard → **Edge Functions** → `scan-product` → **Logs**.
