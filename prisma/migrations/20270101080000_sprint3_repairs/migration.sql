-- CreateTable
CREATE TABLE "technicians" (
    "user_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "specialty" TEXT NOT NULL,
    CONSTRAINT "technicians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "work_orders" (
    "ticket_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "technician_id" INTEGER NOT NULL,
    "assigned_by_id" INTEGER NOT NULL,
    "assigned_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    CONSTRAINT "work_orders_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "work_orders_technician_id_fkey" FOREIGN KEY ("technician_id") REFERENCES "technicians" ("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "work_orders_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "repair_reports" (
    "ticket_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "actions" TEXT NOT NULL,
    "parts" TEXT NOT NULL,
    "cost_toman" INTEGER NOT NULL,
    "submitted_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" DATETIME,
    "confirmed_by_id" INTEGER,
    CONSTRAINT "repair_reports_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "repair_reports_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "work_orders" ("ticket_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "work_orders_technician_id_idx" ON "work_orders"("technician_id");

-- Keep existing technician logins usable after upgrading from Sprint 2.
INSERT INTO technicians (user_id, specialty)
SELECT id, 'GENERAL' FROM users WHERE role = 'TECHNICIAN';
