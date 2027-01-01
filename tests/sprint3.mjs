// Run after npm run build. All writes use an isolated temporary SQLite database.
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

assert.ok(existsSync(".next/BUILD_ID"), "First run npm run build");
const dir = mkdtempSync(join(tmpdir(), "hamyar-sprint3-"));
const url = "file:" + join(dir, "test.db").replaceAll("\\", "/");
const env = {
  ...process.env,
  DATABASE_URL: url,
  JWT_SECRET: randomBytes(32).toString("hex"),
  NEXT_TELEMETRY_DISABLED: "1",
};
const db = new PrismaClient({ datasourceUrl: url });
let app, origin;
const host = "127.0.0.1";

async function login(role, phoneNumber, password = "123456") {
  const res = await fetch(origin + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, phoneNumber, password }),
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
}

async function check(cookie, method, path, body, expected) {
  const res = await fetch(origin + path, {
    method,
    headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  const content = await res.text();
  assert.equal(
    res.status,
    expected,
    method +
      " " +
      path +
      " returned " +
      res.status +
      " " +
      content.slice(0, 150),
  );
  return content;
}

try {
  const run = (...args) =>
    execFileSync(process.execPath, args, { env, stdio: "inherit" });
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("--import", "tsx", "prisma/seed.ts");
  const socket = createServer().listen(0, host);
  await once(socket, "listening");
  const { port } = socket.address();
  socket.close();
  await once(socket, "close");
  origin = "http://" + host + ":" + port;
  app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      host,
      "--port",
      String(port),
    ],
    { env, stdio: "inherit" },
  );
  for (let i = 0; i < 75; i++) {
    if (app.exitCode !== null) throw new Error("Server failed to start");
    if (
      await fetch(origin + "/login")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await sleep(200);
  }
  const manager = await login("MANAGER", "09120000001");
  const other = await login("TECHNICIAN", "09120000007");
  const resident = await login("RESIDENT", "09120000003");
  const ticket = await db.ticket.findUniqueOrThrow({
    where: { trackingCode: "HS-1405-1041" },
  });
  const techPath = "/api/manager/technicians";
  const profile = {
    fullName: "علی منصوری",
    phoneNumber: "09120000010",
    specialty: "PLUMBING",
    password: "Hamyar14",
  };
  await check(resident, "POST", techPath, profile, 403);
  await check(manager, "POST", techPath, profile, 201);
  await check(manager, "POST", techPath, profile, 409);
  const user = await db.user.findUniqueOrThrow({
    where: { phoneNumber: profile.phoneNumber },
  });
  await check(
    manager,
    "PATCH",
    techPath,
    { ...profile, userId: user.id, fullName: "علی منصوریان" },
    200,
  );
  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } })).fullName,
    "علی منصوریان",
  );
  await check(manager, "PATCH", techPath, { ...profile, userId: user.id }, 200);
  const tech = await login("TECHNICIAN", profile.phoneNumber, profile.password);
  const work = "/api/tickets/" + ticket.id + "/work-order";
  const assign = {
    action: "assign",
    technicianId: user.id,
    note: "محل نشتی را بررسی کنید.",
  };
  const report = {
    action: "report",
    actions: "تعویض رابط و آزمایش نشتی",
    parts: "رابط لوله و نوار تفلون",
    costToman: 850000,
  };
  const confirm = { action: "confirm" };
  const wrong = await db.user.findUniqueOrThrow({
    where: { phoneNumber: "09120000006" },
  });
  await check(resident, "POST", work, assign, 403);
  await check(
    manager,
    "POST",
    work,
    { ...assign, technicianId: wrong.id },
    400,
  );
  await check(manager, "POST", work, assign, 200);
  await check(manager, "POST", work, assign, 409);
  await check(manager, "POST", work, confirm, 409);
  await check(
    manager,
    "PATCH",
    "/api/tickets/" + ticket.id + "/status",
    { status: "RESOLVED" },
    409,
  );
  await check(other, "POST", work, report, 403);
  await check(tech, "POST", work, { ...report, costToman: -1 }, 400);
  await check(tech, "POST", work, report, 200);
  await check(tech, "POST", work, report, 409);
  await check(tech, "POST", work, confirm, 403);
  await check(manager, "POST", work, confirm, 200);
  await check(manager, "POST", work, confirm, 409);
  const closed = await db.ticket.findUniqueOrThrow({
    where: { id: ticket.id },
    include: {
      workOrder: { include: { report: true } },
      notifications: true,
      statusLogs: true,
    },
  });
  assert.equal(closed.status, "RESOLVED");
  assert.equal(closed.workOrder.technicianId, user.id);
  assert.equal(closed.workOrder.report.costToman, 850000);
  assert.equal(
    closed.workOrder.report.confirmedById,
    closed.workOrder.assignedById,
  );
  assert.ok(closed.workOrder.report.confirmedAt);
  assert.equal(
    closed.notifications.filter(
      (n) => n.userId === ticket.residentId && n.type === "STATUS_CHANGED",
    ).length,
    2,
  );
  assert.ok(
    closed.notifications.some(
      (n) => n.userId === user.id && n.type === "ASSIGNED",
    ),
  );
  assert.ok(
    closed.notifications.some(
      (n) =>
        n.userId === closed.workOrder.assignedById &&
        n.type === "REPORT_SUBMITTED",
    ),
  );
  const archive = await check(
    manager,
    "GET",
    "/manager/archive?category=PLUMBING&q=" + encodeURIComponent("نشتی"),
    undefined,
    200,
  );
  assert.ok(archive.includes(ticket.trackingCode));
  assert.ok(!archive.includes("HS-1405-1039"));
  const tracked = await check(
    resident,
    "GET",
    "/api/tickets/track/" + ticket.trackingCode,
    undefined,
    200,
  );
  assert.equal(JSON.parse(tracked).ticket.status, "RESOLVED");
  console.log(
    "PASS: PB10, PB11, PB12, PB13, notifications and resident tracking",
  );
} finally {
  if (app && app.exitCode === null && app.signalCode === null) {
    const stopped = once(app, "exit");
    app.kill("SIGTERM");
    await stopped;
  }
  await db.$disconnect();
  rmSync(dir, { recursive: true, force: true });
}
