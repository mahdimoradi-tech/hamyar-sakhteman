# SPEC.md — Hamyar Sakhteman (همیار ساختمان) — Sprint 1 MVP (PWA)

## 1. Project Overview
**Hamyar Sakhteman** is a Mobile-First, Persian (RTL) **Progressive Web App (PWA)** for Smart Residential Building Facility Management. It digitizes maintenance ticketing between **Residents**, **Building Managers**, and **Technicians**.

### Sprint 1 Scope (STRICT — Do NOT build Sprint 2/3 features)
Implement **ONLY** Product Backlog items **PB01 through PB05** plus core infrastructure:
- **PB01 — Authentication & Role-Based Login:** Mobile number + password login with role detection (`RESIDENT`, `MANAGER`, `TECHNICIAN`).
- **PB02 — Resident Registration & Unit Verification:** Resident signup linked to a specific residential unit, requiring manager approval (`is_verified = true`) before login/ticket submission.
- **PB03 — Submit Maintenance Ticket with Media Attachment:** Verified residents submit a malfunction ticket with category, title, description, and optional photo/video attachment (max 10 MB).
- **PB04 — Unique Tracking Code Generation & Confirmation:** Auto-generate a unique tracking code (`HS-1405-XXXX`), save ticket with initial status `RECEIVED`, and display a dedicated confirmation screen.
- **PB05 — Mobile-First Manager Panel (Ticket List & Details + Unit Approval):** Manager views KPI summary cards, browses all submitted tickets, inspects full ticket details + attached media preview, and approves pending resident units from PB02.

*Out of Scope for Sprint 1:* Assigning technicians to tickets, technician repair updates, preventive maintenance schedules, SMS gateway integration, online payment/monthly building charge accounting. (Keep the architecture clean and modular so Sprints 2 & 3 can extend it effortlessly.)

---

## 2. Tech Stack & Constraints
- **Framework:** Next.js 15+ (App Router, TypeScript strict mode)
- **Styling:** Tailwind CSS (Mobile-First, RTL-first)
- **Icons:** `lucide-react`
- **Font:** `Vazirmatn` loaded via `next/font/google`
- **ORM & Database:** Prisma ORM + SQLite (`file:./dev.db`)
- **Authentication & Security:** `bcryptjs` (salt rounds: 10) + `jose` (Edge-compatible HS256 JWT stored in `httpOnly`, `SameSite=Lax` cookie)
- **Validation:** `zod` for all API input payloads
- **File Storage:** Local filesystem under `public/uploads/` (served statically or via dedicated API route `/api/uploads/[filename]` so newly uploaded runtime files work reliably in both `next dev` and `next start`)

---

## 3. PWA (Progressive Web App) Requirements
This project MUST function as an installable, app-like **Mobile-First PWA**:
1. **Web App Manifest (`public/manifest.json`):**
   - `name`: `"همیار ساختمان"`
   - `short_name`: `"همیار ساختمان"`
   - `description`: `"سامانه مدیریت یکپارچه خدمات فنی و نگهداری مجتمع‌های مسکونی"`
   - `lang`: `"fa"`
   - `dir`: `"rtl"`
   - `start_url`: `"/login"`
   - `scope`: `"/"`
   - `display`: `"standalone"`
   - `orientation`: `"portrait"`
   - `theme_color`: `"#2563EB"`
   - `background_color`: `"#F1F5F9"`
   - Icons: Generate clean app icons `public/icons/icon-192.png` and `public/icons/icon-512.png` (blue building emblem on white rounded background).
2. **Service Worker (`public/sw.js`):**
   - Register via a lightweight client component `<PwaRegister />` mounted in `app/layout.tsx`.
   - Strategy:
     - **Network-First** for HTML navigations (fallback to `/offline` page when offline).
     - **Cache-First** for static assets (`/_next/static/*`, `/icons/*`, fonts).
     - **Network-Only** for `/api/*` routes (never serve stale auth or ticket mutations from cache).
3. **Offline Page (`app/offline/page.tsx`):**
   - Clean Persian message: `"اتصال اینترنت برقرار نیست"` with a retry button `"تلاش مجدد"`.
4. **Mobile App Shell & Viewport:**
   - Root layout sets `<html lang="fa" dir="rtl">` and exports Next.js `metadata` (`manifest: "/manifest.json"`, `appleWebApp: { capable: true, statusBarStyle: "default", title: "همیار ساختمان" }`) and `viewport` (`themeColor: "#2563EB"`, `width: "device-width"`, `initialScale: 1`, `maximumScale: 1`, `viewportFit: "cover"`).
   - Wrap app screens in a centered mobile-app container (`max-w-md mx-auto min-h-dvh bg-[#F8FAFC] shadow-sm relative pb-20`) on desktop viewports so the UI ALWAYS looks like a crisp native mobile app while working edge-to-edge on actual smartphones.

---

## 4. Design System & Localization (Persian RTL)
### Color Palette
- **App Canvas / Outer Background:** `#F1F5F9`
- **Screen Surface:** `#F8FAFC`
- **Card Background:** `#FFFFFF` with subtle border `border-slate-200/80` and soft shadow `shadow-sm`
- **Primary Action / Accent:** `#2563EB` (hover `#1D4ED8`)
- **Dark Navy Accent:** `#1E3A8A`
- **Status Colors:**
  - `RECEIVED` (`دریافت‌شده`): Blue (`bg-[#2563EB] text-white` or soft `bg-blue-100 text-blue-700`)
  - `IN_REVIEW` (`در حال بررسی`): Amber (`bg-amber-500 text-white` or `bg-amber-100 text-amber-800`)
  - `RESOLVED` (`حل‌شده`): Emerald (`bg-emerald-500 text-white` or `bg-emerald-100 text-emerald-800`)

### Domain Enum Constants & Persian Labels
Store clean uppercase strings in SQLite (SQLite does not support native Prisma enums reliably) and map them in `lib/constants.ts`:
- **Roles (`User.role`):**
  - `RESIDENT` → `"ساکن"`
  - `MANAGER` → `"مدیر"`
  - `TECHNICIAN` → `"تکنسین"`
- **Ticket Categories (`Ticket.category`):**
  - `ELEVATOR` → `"آسانسور"`
  - `PLUMBING` → `"لوله‌کشی"`
  - `ELECTRICAL` → `"برق"`
  - `BOILER_ROOM` → `"موتورخانه"`
- **Ticket Statuses (`Ticket.status`):**
  - `RECEIVED` → `"دریافت‌شده"`
  - `IN_REVIEW` → `"در حال بررسی"`
  - `RESOLVED` → `"حل‌شده"`

---

## 5. Database Schema (`prisma/schema.prisma`)
Must match the Sprint 1 ERD **100%** (4 relational tables with exact table and column mappings):

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id           Int      @id @default(autoincrement())
  fullName     String   @map("full_name")
  phoneNumber  String   @unique @map("phone_number")
  passwordHash String   @map("password_hash")
  role         String   @default("RESIDENT") // RESIDENT | MANAGER | TECHNICIAN
  isVerified   Boolean  @default(false) @map("is_verified")
  createdAt    DateTime @default(now()) @map("created_at")

  units        Unit[]
  tickets      Ticket[]

  @@map("users")
}

model Unit {
  id         Int     @id @default(autoincrement())
  unitNumber String  @map("unit_number")
  floor      Int
  blockName  String  @default("بلوک A") @map("block_name")
  residentId Int     @map("resident_id")

  resident   User     @relation(fields: [residentId], references: [id], onDelete: Cascade)
  tickets    Ticket[]

  @@map("units")
}

model Ticket {
  id           Int      @id @default(autoincrement())
  trackingCode String   @unique @map("tracking_code")
  title        String
  category     String   // ELEVATOR | PLUMBING | ELECTRICAL | BOILER_ROOM
  description  String
  status       String   @default("RECEIVED") // RECEIVED | IN_REVIEW | RESOLVED
  unitId       Int      @map("unit_id")
  residentId   Int      @map("resident_id")
  createdAt    DateTime @default(now()) @map("created_at")

  unit         Unit               @relation(fields: [unitId], references: [id], onDelete: Cascade)
  resident     User               @relation(fields: [residentId], references: [id], onDelete: Cascade)
  attachments  TicketAttachment[]

  @@map("tickets")
}

model TicketAttachment {
  id         Int      @id @default(autoincrement())
  ticketId   Int      @map("ticket_id")
  fileUrl    String   @map("file_url")
  fileType   String   @map("file_type") // IMAGE | VIDEO
  uploadedAt DateTime @default(now()) @map("uploaded_at")

  ticket     Ticket   @relation(fields: [ticketId], references: [id], onDelete: Cascade)

  @@map("ticket_attachments")
}

### Seed Data (prisma/seed.ts)
Idempotent seed script (upsert by phoneNumber and trackingCode) creating:
1. Manager: fullName: "مهدی مرادی", phoneNumber: "09120000001", password: "123456", role: "MANAGER", isVerified: true
2. Verified Resident 1: fullName: "علی رضایی", phoneNumber: "09120000002", password: "123456", role: "RESIDENT", isVerified: true, Unit: unitNumber: "402", floor: 4, blockName: "بلوک A"
3. Verified Resident 2: fullName: "سارا احمدی", phoneNumber: "09120000003", password: "123456", role: "RESIDENT", isVerified: true, Unit: unitNumber: "105", floor: 1, blockName: "بلوک A"
4. Verified Resident 3: fullName: "رضا کریمی", phoneNumber: "09120000004", password: "123456", role: "RESIDENT", isVerified: true, Unit: unitNumber: "301", floor: 3, blockName: "بلوک A"
5. Unverified Resident (Pending Approval Demo): fullName: "امیرمحمد سلیمانی", phoneNumber: "09120000005", password: "123456", role: "RESIDENT", isVerified: false, Unit: unitNumber: "204", floor: 2, blockName: "بلوک A"
6. Technician: fullName: "حسین فنی‌کار", phoneNumber: "09120000006", password: "123456", role: "TECHNICIAN", isVerified: true
7. 3 Sample Tickets (matching the UI specification):
   - HS-1405-1042 | Unit 402 | ELEVATOR | "توقف کابین در طبقه 4" | "کابین آسانسور بین طبقه ۳ و ۴ متوقف شده و درب باز نمی‌شود." | RECEIVED
   - HS-1405-1041 | Unit 105 | PLUMBING | "نشتی لوله آب پارکینگ" | "از سقف پارکینگ نزدیک ستون ۴ نشتی آب مداوم وجود دارد." | IN_REVIEW
   - HS-1405-1039 | Unit 301 | ELECTRICAL | "خرابی روشنایی راهرو" | "چراغ سقفی راهرو طبقه سوم خاموش شده و نیاز به تعویض دارد." | RESOLVED

## 6. Authentication, Authorization & Security
- JWT Payload: { userId: number, role: "RESIDENT" | "MANAGER" | "TECHNICIAN", fullName: string, isVerified: boolean }
- Cookie: Name hs_session, httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 (7 days), secure: process.env.NODE_ENV === "production".
- Route Protection (middleware.ts):
  - Public routes: /login, /register, /offline, /api/auth/login, /api/auth/register, /manifest.json, /sw.js, /icons/*.
  - Root / redirects to /login (or to the user's role dashboard if already authenticated).
  - /resident/* -> requires role === "RESIDENT" AND isVerified === true.
  - /manager/* -> requires role === "MANAGER".
  - /technician/* -> requires role === "TECHNICIAN" (renders a clean Sprint-1 placeholder screen explaining technician features arrive in Sprint 2, with a logout button).
- Privacy (NFR Security): Resident phone numbers must ONLY be exposed to MANAGER API endpoints, never leaked to other residents.

## 7. API Endpoints Specification
- POST /api/auth/login [Public]: Validate phoneNumber (/^09\d{9}$/), password, role. If user is RESIDENT and isVerified === false, return 403 with { error: "حساب کاربری شما هنوز توسط مدیر ساختمان تأیید نشده است." }. On success set hs_session cookie and return user info.
- POST /api/auth/register [Public]: Validate fullName, phoneNumber, unitNumber, floor, optional blockName, password (min 6 chars). Check duplicate phone (409). Atomically create User(role="RESIDENT", isVerified=false) + Unit. Return 201.
- POST /api/auth/logout [Any Auth]: Clear hs_session cookie. Return 200.
- GET /api/auth/me [Any Auth]: Return current authenticated user profile + units.
- POST /api/tickets [RESIDENT verified]: Accept multipart/form-data: category, title, description, optional file (max 10 MB; allowed MIME: image/jpeg, image/png, image/webp, video/mp4). Save file to public/uploads/<uuid>.<ext>. Generate unique trackingCode (HS-1405-XXXX). Save Ticket + optional TicketAttachment. Return 201 with created ticket & trackingCode.
- GET /api/tickets [RESIDENT or MANAGER]: If RESIDENT return only that resident's tickets (createdAt DESC). If MANAGER return all tickets with unit, resident (name & phone), attachments, plus KPI counts (total, received, inReview, resolved). Support optional ?status= and ?category= query filters.
- GET /api/tickets/[id] [RESIDENT owner or MANAGER]: Return full ticket details including unit, resident, and attachments.
- GET /api/manager/units [MANAGER]: Return all resident units with verification status (isVerified).
- PATCH /api/manager/units/[userId]/verify [MANAGER]: Set User.isVerified = true for a resident. Return 200.
- GET /api/uploads/[filename] [Any Auth]: Safely stream uploaded image/video from public/uploads/ (prevent path traversal).

## 8. UI/UX Screens & Component Details (Mobile-First)
- Screen 1 (/login - PB01): Building emblem icon + title "همیار ساختمان", 3-way segmented role selector ("ساکن" | "مدیر" | "تکنسین"), inputs "شماره موبایل" and "رمز عبور", primary blue button "ورود به سامانه", inline error banner, link to /register ("ساکن جدید هستید؟ ثبت‌نام واحد"), plus a subtle collapsible Demo Helper box with one-tap fill for Manager (09120000001), Verified Resident (09120000002), and Pending Resident (09120000005).
- Screen 2 (/register - PB02): Header "ثبت‌نام و احراز هویت واحد" with back arrow, inputs ("نام و نام خانوادگی", "شماره موبایل", "شماره واحد مسکونی", "طبقه", "رمز عبور"), info badge "پس از تأیید مدیر ساختمان فعال می‌شود", primary blue button "ثبت‌نام واحد", and pending-approval success state.
- Screen 3 (/resident - PB03): Top bar with resident name, unit badge (e.g. "واحد 402"), and logout icon. Tab "ثبت تیکت": 4 selectable category icon chips ("آسانسور", "لوله‌کشی", "برق", "موتورخانه"), "عنوان خرابی", "توضیحات مشکل", dashed upload box "بارگذاری عکس یا ویدئو" (live preview + 10 MB validation), button "ثبت درخواست". Tab "تیکت‌های من": list of resident's own tickets with tracking code and status badge. Fixed bottom mobile nav.
- Screen 4 (/resident/tickets/success/[code] - PB04): Green circular checkmark, heading "تیکت با موفقیت ثبت شد", highlighted white card with "کد رهگیری", bold code (HS-1405-XXXX) with copy button, blue status badge "وضعیت: دریافت‌شده", button "بازگشت به پنل".
- Screen 5 (/manager - PB05): Header "پنل مدیریت - لیست تیکت‌ها" + logout icon.
  - Tab 1 ("تیکت‌ها"): 2x2 KPI grid ("کل تیکت‌ها", "جدید", "در حال بررسی", "حل‌شده"), status filter pills, vertical ticket cards (tapping opens /manager/tickets/[id]).
  - Ticket Details (/manager/tickets/[id]): Header "جزئیات تیکت", card with trackingCode, status badge, unit, resident name & phone, category, title, description, date, real media preview (<img> or <video controls>), button "بازگشت به لیست".
  - Tab 2 ("واحدها"): Lists "در انتظار تأیید" and "تأییدشده" units; pending cards have green "تأیید واحد" button calling PATCH /api/manager/units/[userId]/verify.
  - Tab 3 ("داشبورد"): Category counts and verified vs pending unit summary.
  - Fixed mobile bottom nav: "تیکت‌ها" | "واحدها" | "داشبورد".

## 9. Recommended Folder Structure
    hamyar-sakhteman/
    ├── prisma/ (schema.prisma, seed.ts)
    ├── public/ (icons/icon-192.png, icons/icon-512.png, uploads/, manifest.json, sw.js)
    ├── src/
    │   ├── app/ (api/*, login, register, resident, resident/tickets/success/[code], manager, manager/tickets/[id], technician, offline, layout.tsx, globals.css)
    │   ├── components/ (PwaRegister.tsx, MobileShell.tsx, BottomNav.tsx, StatusBadge.tsx)
    │   ├── lib/ (prisma.ts, auth.ts, constants.ts, tracking.ts)
    │   └── middleware.ts
    ├── .env
    ├── next.config.ts
    └── SPEC.md

## 10. Environment Variables (.env)
    DATABASE_URL="file:./dev.db"
    JWT_SECRET="hamyar-sakhteman-sprint1-super-secret-key-change-in-prod"

## 11. Agent Execution & Verification Checklist
Before finishing, the agent MUST verify:
1. Run `npx prisma migrate dev --name init` and `npx prisma db seed` with zero errors.
2. Run `npm run build` with zero TypeScript or Next.js errors.
3. Verify `/manifest.json` returns 200 OK and `/sw.js` registers cleanly.
4. Test end-to-end flow: register new resident (blocked with 403 until approved) -> login as Manager (09120000001 / 123456) and approve resident -> login as that resident and submit ticket with image -> verify tracking code screen -> confirm new ticket and uploaded image appear in Manager panel.

## 12. Git & GitHub Workflow (Automated Version Control)
The agent MUST follow this Git workflow automatically throughout development without waiting for manual reminders.

### 12.1 Repository Hygiene (.gitignore & Secrets)
Before the very first commit, ensure `.gitignore` strictly excludes:
- `node_modules/`, `.next/`, `out/`
- `.env`, `.env.local`, `.env*.local`
- `prisma/dev.db`, `prisma/dev.db-journal`
- `public/uploads/*` (EXCEPT `!public/uploads/.gitkeep`)
Always commit a safe `.env.example` template with placeholder values instead of `.env`. Never commit real secrets or binary database files.

### 12.2 Sprint Branching Strategy
- `main`: Protected, stable branch. Must ALWAYS pass `npm run build`. Do NOT commit sprint feature work directly to `main`.
- Sprint Branch Naming: `sprint/01-mvp` (future sprints: `sprint/02-dispatch`, `sprint/03-pm-reports`).
- Initialization Step (Before Phase 1 coding):
  1. Ensure Git is initialized and connected to the GitHub remote (`origin`).
  2. If `main` has no initial commit yet, commit `SPEC.md` and `.gitignore` to `main` (`chore(init): add Sprint 1 SPEC.md and gitignore`) and push `origin main`.
  3. Create and switch to the Sprint 1 branch: `git checkout -b sprint/01-mvp` and push it (`git push -u origin sprint/01-mvp`).

### 12.3 Task-Level Commit & Push Standard
After completing EACH logical task / PB item on `sprint/01-mvp` (and verifying `npm run build` or TypeScript check passes with zero errors), immediately stage, commit, and push to `origin sprint/01-mvp`.
- Commit Format (Conventional Commits + Backlog ID): `<type>(<scope>): <concise imperative summary>`
- Required Sprint 1 Commit Sequence:
  1. `chore(infra): initialize Next.js PWA boilerplate, RTL layout, Prisma SQLite schema, and seed`
  2. `feat(PB01): implement role-based authentication APIs, JWT middleware, and mobile login UI`
  3. `feat(PB02): implement resident unit registration API, pending UI, and manager unit verification`
  4. `feat(PB03): implement maintenance ticket API, 10MB media upload handler, and resident form`
  5. `feat(PB04): implement unique HS-1405-XXXX tracking code generator and confirmation screen`
  6. `feat(PB05): implement mobile-first manager dashboard, KPI cards, and ticket details view`
  7. `test(sprint-01): pass Section 11 verification checklist and finalize build`
- If a bug fix is needed during testing, commit it cleanly as `fix(<PB-ID>): <description>` and push.

### 12.4 End-of-Sprint Merge & Release Tag
ONLY after ALL items in Section 11 (Verification Checklist) pass with zero errors:
1. Ensure working tree on `sprint/01-mvp` is clean and pushed to `origin sprint/01-mvp`.
2. Switch to `main` and update: `git checkout main && git pull origin main`.
3. Merge using `--no-ff` so the Sprint 1 branch history remains visibly preserved in GitHub's network graph:
   `git merge --no-ff sprint/01-mvp -m "merge: complete Sprint 1 MVP (PB01-PB05)"`
4. Create an annotated release tag:
   `git tag -a v0.1.0-sprint1 -m "Sprint 1 MVP Release (PB01-PB05)"`
5. Push `main` and the release tag:
   `git push origin main --tags`
- Safety Rules: NEVER use `git push --force` on `main`. Keep the `sprint/01-mvp` branch on GitHub after merging so sprint commit history remains inspectable.