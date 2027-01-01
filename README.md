# همیار ساختمان (Hamyar Sakhteman)

وب‌اپلیکیشن پیش‌رونده (**PWA**) و Mobile-First فارسی (**RTL**) برای ثبت، پیگیری و مدیریت درخواست‌های خرابی و تعمیرات ساختمان.

## ویژگی‌های پیاده‌سازی‌شده

- **اسپرینت ۱ (`PB01` تا `PB05`):**
  - احراز هویت و ورود بر اساس نقش (`RESIDENT`, `MANAGER`, `TECHNICIAN`) با JWT در کوکی `httpOnly`
  - ثبت‌نام ساکن به‌همراه واحد مسکونی و تأیید حساب توسط مدیر
  - ثبت تیکت خرابی همراه با تصویر/ویدئو (حداکثر ۱۰ مگابایت) و ذخیره در `public/uploads/`
  - تولید کد پیگیری یکتا (`HS-1405-XXXX`) و صفحه تأیید
  - پنل موبایل مدیر (کارت‌های KPI، لیست و جزئیات تیکت‌ها، تأیید واحدها)
- **اسپرینت ۲ (`PB06` تا `PB09`):**
  - تغییر وضعیت ۴مرحله‌ای تیکت (`RECEIVED` ← `IN_REVIEW` ← `TECHNICIAN_DISPATCHED` ← `RESOLVED`) همراه با یادداشت و تاریخچه (`TicketStatusLog`)
  - پیگیری آنلاین با کد پیگیری و تایم‌لاین ۴مرحله‌ای برای ساکن
  - اعلان خودکار تغییر وضعیت به ساکن و اعلان ثبت تیکت جدید به مدیر

مستندات کامل‌تر در [`SPEC.md`](./SPEC.md) و [`SPEC_SPRINT2.md`](./SPEC_SPRINT2.md) قرار دارد.

## فناوری‌ها

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS 4 + فونت `Vazirmatn` + `lucide-react`
- **Database:** Prisma ORM 6 + SQLite
- **Auth & Validation:** `jose` (HS256 JWT) + `bcryptjs` + `zod`

## پیش‌نیازها

- Node.js (نسخه ۲۰ یا بالاتر توصیه می‌شود) و `npm`
- Git

## راه‌اندازی محلی (Local Setup)

### ۱. دریافت پروژه و نصب وابستگی‌ها

```bash
git clone https://github.com/mahdimoradi-tech/hamyar-sakhteman.git
cd hamyar-sakhteman
npm install
```

### ۲. ساخت فایل `.env`

فایل `.env.example` را با نام `.env` کپی کنید:

- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```
- **Windows PowerShell:**
  ```powershell
  Copy-Item .env.example .env
  ```

سپس در فایل `.env` یک مقدار تصادفی و امن برای `JWT_SECRET` قرار دهید (برای تولید مقدار در ترمینال: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). مقدار پیش‌فرض `DATABASE_URL` روی `"file:./dev.db"` تنظیم شده است.

### ۳. آماده‌سازی دیتابیس و داده‌های نمونه

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

### ۴. اجرای سرور توسعه

```bash
npm run dev
```

برنامه روی `http://localhost:3000` در دسترس خواهد بود.

## اسکریپت‌های پرکاربرد

| دستور | توضیح |
| --- | --- |
| `npm run dev` | اجرای سرور توسعه Next.js |
| `npm run build` | ساخت نسخه تولیدی (Production Build) |
| `npm run start` | اجرای نسخه تولیدی |
| `npm run lint` | بررسی کد با ESLint |

## حساب‌های کاربری آزمایشی (Seed)

پس از اجرای `npx prisma db seed`، حساب‌های زیر با رمز عبور **`123456`** ساخته می‌شوند:

| نقش | نام | شماره موبایل | وضعیت |
| --- | --- | --- | --- |
| مدیر (`MANAGER`) | مهدی مرادی | `09120000001` | تأییدشده |
| ساکن (`RESIDENT`) | علی رضایی (واحد ۴۰۲) | `09120000002` | تأییدشده |
| ساکن (`RESIDENT`) | سارا احمدی (واحد ۱۰۵) | `09120000003` | تأییدشده |
| ساکن (`RESIDENT`) | رضا کریمی (واحد ۳۰۱) | `09120000004` | تأییدشده |
| ساکن (`RESIDENT`) | امیرمحمد سلیمانی (واحد ۲۰۴) | `09120000005` | در انتظار تأیید |
| تکنسین (`TECHNICIAN`) | حسین فنی‌کار | `09120000006` | تأییدشده |

## ساختار شاخه‌ها و تگ‌ها

- `main` — نسخه اصلی و نهایی
- `sprint/01-mvp` (تگ `v0.1.0-sprint1`) — خروجی اسپرینت ۱
- `sprint/02-tracking-notifications` (تگ `v0.2.0-sprint2`) — خروجی اسپرینت ۲

## نکات مهم

- فایل‌ها و پوشه‌های `node_modules/`، `.next/`، `.env`، `prisma/*.db`، محتوای `public/uploads/*` و `screenshots/` در `.gitignore` قرار دارند و روی گیت‌هاب آپلود نمی‌شوند.
- هر عضو تیم پس از کلون کردن پروژه باید مراحل ۲ و ۳ را روی سیستم خودش اجرا کند تا فایل `.env` و دیتابیس محلی SQLite ساخته شود.
