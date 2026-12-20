# SPEC_SPRINT2.md — Hamyar Sakhteman (همیار ساختمان) — Sprint 2 (Transparency & Real-Time Notifications)

## 1. Sprint 2 Objective & Scope (STRICT)
Build directly on top of the completed Sprint 1 PWA (`main` branch, Next.js App Router + TypeScript + Tailwind CSS + Prisma + SQLite). Preserve ALL Sprint 1 functionality (`PB01`–`PB05`) without breaking any existing flows.

Implement **ONLY** Sprint 2 Product Backlog items (**PB06 through PB09**):
- **PB06 — Change Ticket Status (Manager):** Manager updates any ticket across 4 lifecycle stages (`RECEIVED` -> `IN_REVIEW` -> `TECHNICIAN_DISPATCHED` -> `RESOLVED`), optionally attaching a status note. Every transition is logged in `ticket_status_logs`.
- **PB07 — Online Ticket Tracking & Visual Timeline (Resident):** Residents view live ticket status in "تیکت‌های من", search/track any of their tickets via `trackingCode` (e.g., `HS-1405-1286`), and inspect a crisp 4-step visual Timeline with exact timestamps and manager notes.
- **PB08 — Automatic Status Notification to Resident:** Whenever a manager changes a ticket's status (`PB06`), the backend automatically creates a persistent `Notification` record for the ticket's resident, updates the unread badge on the resident's bell icon, and displays a live in-app Toast banner (plus optional browser Web Notification if granted).
- **PB09 — Instant New-Ticket Alert to Manager:** Whenever a resident submits a new ticket (`POST /api/tickets`), the backend automatically creates a persistent `Notification` record for ALL `MANAGER` users, updating their live unread badge and showing an instant Toast alert linking directly to `/manager/tickets/[id]`.

*Out of Scope for Sprint 2:* Assigning specific named technicians (`PB10`–`PB11`), repair parts/cost entry (`PB12`), equipment archive (`PB13`), preventive maintenance (`PB14`–`PB15`), financial reports (`PB16`).

---

## 2. Domain Status Lifecycle (4 Stages)
Update `src/lib/constants.ts` to support the full 4-stage lifecycle consistently across Manager & Resident views:
1. `RECEIVED` -> `"دریافت‌شده"` | Color: Blue (`bg-blue-100 text-blue-700`, badge dot `bg-blue-600`)
2. `IN_REVIEW` -> `"در حال بررسی"` | Color: Amber (`bg-amber-100 text-amber-800`, badge dot `bg-amber-500`)
3. `TECHNICIAN_DISPATCHED` -> `"اعزام تکنسین"` | Color: Purple/Indigo (`bg-indigo-100 text-indigo-700`, badge dot `bg-indigo-600`)
4. `RESOLVED` -> `"حل‌شده"` | Color: Emerald (`bg-emerald-100 text-emerald-700`, badge dot `bg-emerald-500`)

Keep the exact same Mobile-First RTL Persian design system (`Vazirmatn`, `#F1F5F9` canvas, `#F8FAFC` surface, `#FFFFFF` cards, `#2563EB` primary blue, `max-w-md mx-auto`).

---

## 3. Database Schema Extension (`prisma/schema.prisma`)
Extend the existing 4 models from Sprint 1 (`User`, `Unit`, `Ticket`, `TicketAttachment`) as follows:

1. On `User`: add relation fields:
   - `notifications Notification[]`
   - `statusChanges TicketStatusLog[]`
2. On `Ticket`: add fields & relations:
   - `updatedAt DateTime @updatedAt @map("updated_at")`
   - `statusLogs TicketStatusLog[]`
   - `notifications Notification[]`
3. Add model `TicketStatusLog` (`@@map("ticket_status_logs")`):
   - `id Int @id @default(autoincrement())`
   - `ticketId Int @map("ticket_id")`
   - `fromStatus String? @map("from_status")` (null on initial ticket creation)
   - `toStatus String @map("to_status")`
   - `note String?`
   - `changedById Int @map("changed_by_id")`
   - `createdAt DateTime @default(now()) @map("created_at")`
   - Relations: `ticket -> Ticket (onDelete: Cascade)`, `changedBy -> User (onDelete: Cascade)`
4. Add model `Notification` (`@@map("notifications")`):
   - `id Int @id @default(autoincrement())`
   - `userId Int @map("user_id")`
   - `ticketId Int? @map("ticket_id")`
   - `type String` (`STATUS_CHANGED` | `NEW_TICKET`)
   - `title String`
   - `message String`
   - `isRead Boolean @default(false) @map("is_read")`
   - `createdAt DateTime @default(now()) @map("created_at")`
   - Relations: `user -> User (onDelete: Cascade)`, `ticket -> Ticket? (onDelete: Cascade)`

### Seed Data Update (`prisma/seed.ts`)
Keep existing Sprint 1 seed idempotent and enhance it with:
- Ensure the seeded tickets cover all 4 statuses (e.g., add a 4th ticket `HS-1405-1043` for Unit `402` in `TECHNICIAN_DISPATCHED` status, e.g., `"تنظیم فشار پمپ موتورخانه"`, OR keep the existing 3 + add 1 dispatched ticket so all 4 stages are visible in demos).
- Seed realistic `TicketStatusLog` entries for each seeded ticket so the Timeline looks rich immediately.
- Seed 2 sample `Notification` records (1 unread `NEW_TICKET` alert for Manager, 1 unread `STATUS_CHANGED` alert for Resident `09120000002`) so notifications can be previewed right away.

---

## 4. API Endpoints Specification (Sprint 2)

1. **`PATCH /api/tickets/[id]/status` [MANAGER only]**
   - Body (Zod validated): `{ status: "RECEIVED" | "IN_REVIEW" | "TECHNICIAN_DISPATCHED" | "RESOLVED", note?: string }`
   - Inside a Prisma `$transaction`:
     a. Fetch current ticket (return `404` if not found; return `400` if status unchanged and no note).
     b. Update `Ticket.status` (and `updatedAt`).
     c. Create `TicketStatusLog` (`fromStatus`, `toStatus`, `note`, `changedById: session.userId`).
     d. **PB08 Auto-Notification:** Create `Notification` for `ticket.residentId` with:
        - `type: "STATUS_CHANGED"`
        - `ticketId: ticket.id`
        - `title: "به‌روزرسانی وضعیت تیکت"`
        - `message: "وضعیت تیکت ${ticket.trackingCode} (${ticket.title}) به «${STATUS_LABEL_FA}» تغییر یافت."` (+ note summary if provided)
   - Return `200` with updated ticket and new `statusLogs`.

2. **Update `POST /api/tickets` [RESIDENT verified — existing Sprint 1 endpoint]**
   - Inside the creation transaction, ALSO:
     a. Create initial `TicketStatusLog` (`fromStatus: null`, `toStatus: "RECEIVED"`, `note: "تیکت توسط ساکن ثبت شد."`, `changedById: session.userId`).
     b. **PB09 Instant Manager Alert:** Find all users with `role: "MANAGER"` and create a `Notification` for each:
        - `type: "NEW_TICKET"`
        - `ticketId: createdTicket.id`
        - `title: "ثبت تیکت خرابی جدید"`
        - `message: "تیکت جدید ${createdTicket.trackingCode} توسط واحد ${unit.unitNumber} ثبت شد: ${createdTicket.title}"`

3. **Update `GET /api/tickets` & `GET /api/tickets/[id]`**
   - `GET /api/tickets`: Include `dispatched` count in Manager KPIs (`total`, `received`, `inReview`, `dispatched`, `resolved`) and support `?status=TECHNICIAN_DISPATCHED` and `?q=` (search by trackingCode or title).
   - `GET /api/tickets/[id]`: Include `statusLogs` ordered by `createdAt ASC` (with `changedBy.fullName` and `changedBy.role`).

4. **`GET /api/tickets/track/[code]` [RESIDENT verified or MANAGER]**
   - Normalize code (trim, uppercase).
   - Look up ticket by `trackingCode` including `unit`, `attachments`, and `statusLogs` (ordered `ASC`).
   - Authorization: if `RESIDENT`, allow ONLY if `ticket.residentId === session.userId` (return `403` otherwise to preserve building privacy).
   - Return `200` with full tracking payload, or `404` (`"تیکتی با این کد رهگیری یافت نشد."`).

5. **`GET /api/notifications` [Any Auth]**
   - Return current user's notifications ordered by `createdAt DESC` (limit 30) plus `unreadCount`.

6. **`PATCH /api/notifications/[id]/read` [Any Auth]**
   - Mark a single notification owned by `session.userId` as `isRead: true`. Return `200`.

7. **`PATCH /api/notifications/read-all` [Any Auth]**
   - Mark all unread notifications for `session.userId` as `isRead: true`. Return `200`.

---

## 5. Real-Time Notification Mechanism (Reliable PWA Architecture)
Create a reusable client component `src/components/NotificationCenter.tsx` mounted in the top header of both `/resident` and `/manager`:
- **Bell Icon Button** with a crisp red circular badge displaying `unreadCount` (hidden when 0).
- **Live Polling (Every 5 seconds):** Polls `GET /api/notifications` while tab is visible (`document.visibilityState === "visible"`).
- **Instant Toast Popup:** Tracks the highest seen `notification.id` in a `useRef`. Whenever a newer unread notification arrives, immediately slides in a clean Persian Toast banner at the top of the mobile frame (showing title, message, and a tap-to-open link to the ticket) and triggers browser `new Notification(...)` if `Notification.permission === "granted"`.
- **Notification Drawer / Sheet:** Tapping the Bell opens a sleek slide-down/modal panel titled `"اعلان‌ها"` with a `"خواندن همه"` button, unread blue indicator dots, relative Persian time/date, and tap-to-navigate (marks notification read and navigates directly to `/manager/tickets/[id]` for Manager or `/resident/tickets/[id]` for Resident).

---

## 6. UI/UX Screens to Build / Enhance (Mobile-First RTL)

1. **Manager Ticket Details — `/manager/tickets/[id]` (PB06):**
   - Keep existing Sprint 1 layout & info cards intact.
   - Add a clean white card titled `"به‌روزرسانی وضعیت تیکت"`:
     - 4 selectable status step buttons/pills (`دریافت‌شده`, `در حال بررسی`, `اعزام تکنسین`, `حل‌شده`) with current status highlighted.
     - Optional textarea: `"یادداشت مدیر (اختیاری)"` (placeholder: `"مثلاً: تکنسین آسانسور برای ساعت ۱۵ هماهنگ شد..."`).
     - Primary blue button: `"ذخیره و ارسال اعلان به ساکن"` (shows loading state + instant green confirmation toast `"وضعیت تیکت به‌روزرسانی شد و اعلان به ساکن ارسال گردید"`).
   - Add `"تاریخچه تغییرات وضعیت"` card below showing chronological status log entries.

2. **Manager Ticket List — `/manager` (PB06 & PB09):**
   - Add `<NotificationCenter />` bell icon to top header right beside refresh & logout icons.
   - Update filter pills to include all 5 options: `"همه"`, `"دریافت‌شده"`, `"در حال بررسی"`, `"اعزام تکنسین"`, `"حل‌شده"`.
   - Update KPI cards (compact 2x2 or 5-chip summary) so `"اعزام تکنسین"` is clearly visible.

3. **Resident "My Tickets" & Tracking Search — `/resident` (PB07 & PB08):**
   - Add `<NotificationCenter />` bell icon to the resident top header.
   - In the `"تیکت‌های من"` tab:
     - Add a crisp top search card: `"پیگیری با کد رهگیری"` with input (e.g., `HS-1405-1286`) and blue `"پیگیری"` button calling `/api/tickets/track/[code]` and navigating directly to `/resident/tickets/[id]` (or showing inline Persian error if not found).
     - Each ticket card in `"تیکت‌های من"` displays `trackingCode`, `title`, category pill, colored status badge, and a `"پیگیری وضعیت >"` action opening `/resident/tickets/[id]`.

4. **Resident Ticket Tracking Timeline Page — `/resident/tickets/[id]` (PB07):**
   - Header: `"پیگیری وضعیت تیکت"` + tracking code + back arrow to `/resident`.
   - **Visual 4-Step Vertical Timeline Card (`مراحل رسیدگی`):**
     - Displays the 4 stages (`دریافت‌شده`, `در حال بررسی`, `اعزام تکنسین`, `حل‌شده`) with vertical connecting line:
       - Completed stages: solid emerald/blue circle with checkmark + Persian date/time + manager note (if any).
       - Current active stage: highlighted glowing blue ring + `"مرحله فعلی"` pill.
       - Upcoming stages: subtle muted gray circle.
   - Below Timeline: Ticket summary card (category, title, description, attached photo/video preview if present).

---

## 7. Git & GitHub Workflow (Sprint 2 — Automated)
Follow the exact same version control discipline established in Sprint 1:
1. Before coding: ensure `main` is clean and up to date, then create and switch to branch:
   `git checkout -b sprint/02-tracking-notifications` and `git push -u origin sprint/02-tracking-notifications`.
2. Commit and push to `origin sprint/02-tracking-notifications` after EACH completed PB item (after verifying zero TypeScript/build errors):
   - `chore(sprint-02): extend Prisma schema with TicketStatusLog, Notification, and 4-stage status`
   - `feat(PB06): implement manager 4-stage ticket status update API, logs, and mobile UI`
   - `feat(PB07): implement resident tracking-code search API and visual 4-step timeline page`
   - `feat(PB08): implement automatic resident status-change notifications and notification center`
   - `feat(PB09): implement instant new-ticket manager alerts and live notification polling`
   - `test(sprint-02): pass Sprint 2 verification checklist and finalize build`
3. ONLY after ALL Verification Checklist items pass with zero errors:
   - `git checkout main && git pull origin main`
   - `git merge --no-ff sprint/02-tracking-notifications -m "merge: complete Sprint 2 Transparency & Notifications (PB06-PB09)"`
   - `git tag -a v0.2.0-sprint2 -m "Sprint 2 Release (PB06-PB09)"`
   - `git push origin main --tags`

---

## 8. Sprint 2 Verification Checklist
Before merging to `main`, the agent MUST verify:
1. `npx prisma migrate dev --name sprint2_tracking_notifications` and `npx prisma db seed` succeed cleanly.
2. `npm run build` passes with ZERO TypeScript or Next.js errors.
3. End-to-end test:
   - Resident (`09120000002`) submits a new ticket -> Manager (`09120000001`) receives an unread `NEW_TICKET` notification (`PB09`) with bell badge + Toast alert.
   - Manager opens the ticket, updates status to `"اعزام تکنسین"` (`TECHNICIAN_DISPATCHED`) with a Persian note (`PB06`) -> status log saved -> Resident receives an automatic `STATUS_CHANGED` notification (`PB08`).
   - Resident opens notification or searches the tracking code (`PB07`) -> visual 4-step Timeline accurately shows steps 1–3 completed/active with timestamp and manager note.