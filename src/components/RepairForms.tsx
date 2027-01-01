"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Save,
  Send,
  UserRound,
  Phone,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { normalizeDigits } from "@/lib/constants";
import { specialties, card, inputStyle, label, primary } from "@/lib/repairs";

export type Tech = {
  userId: number;
  specialty: string;
  user: { fullName: string; phoneNumber: string };
};

function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(
    url: string,
    body: object,
    next: string,
    method = "POST",
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        setError((await r.json()).error || "ذخیره انجام نشد.");
        return;
      }
      if (next) router.replace(next);
      router.refresh();
    } catch {
      setError("اتصال به سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }
  return {
    send,
    busy,
    alert: error ? (
      <p
        role="alert"
        className="my-3 rounded-xl bg-rose-50 p-3 text-xs leading-6 text-rose-700"
      >
        {error}
      </p>
    ) : null,
  };
}

export function TechForm({ tech }: { tech?: Tech }) {
  const { send, busy, alert } = useSave();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    send(
      "/api/manager/technicians",
      { ...fields, userId: tech?.userId },
      "/manager/technicians",
      tech ? "PATCH" : "POST",
    );
  }
  return (
    <form onSubmit={submit} className={card + " space-y-5"}>
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <UserRound className="size-5 text-blue-600" />
        اطلاعات تکنسین
      </h2>
      <label className={label}>
        نام و نام خانوادگی
        <input
          name="fullName"
          className={inputStyle}
          required
          minLength={3}
          maxLength={80}
          defaultValue={tech?.user.fullName}
          placeholder="نام کامل تکنسین"
        />
      </label>
      <label className={label}>
        شماره همراه
        <input
          name="phoneNumber"
          inputMode="tel"
          dir="ltr"
          className={inputStyle}
          required
          maxLength={11}
          defaultValue={tech?.user.phoneNumber}
          placeholder="09xxxxxxxxx"
        />
      </label>
      <label className={label}>
        تخصص
        <select
          name="specialty"
          className={inputStyle}
          defaultValue={tech?.specialty || ""}
          required
        >
          <option value="" disabled>
            تخصص را انتخاب کنید
          </option>
          {Object.entries(specialties).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {!tech && (
        <label className={label}>
          رمز عبور اولیه
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            className={inputStyle}
            required
            minLength={8}
            maxLength={64}
            placeholder="حداقل ۸ نویسه"
          />
        </label>
      )}
      {alert}
      <button disabled={busy} className={primary}>
        <Save size={18} />
        {tech ? "ذخیره تغییرات" : "ثبت تکنسین"}
      </button>
    </form>
  );
}

export function AssignForm({ crew, id }: { crew: Tech[]; id: number }) {
  const { send, busy, alert } = useSave();
  const [selected, pick] = useState<number>();
  if (!crew.length)
    return (
      <div className={card + " space-y-4 text-sm"}>
        برای این بخش هنوز تکنسینی تعریف نشده است.
        <Link className={primary + " mt-4"} href="/manager/technicians?new=1">
          افزودن تکنسین
        </Link>
      </div>
    );
  return (
    <form
      className={card + " space-y-4"}
      onSubmit={(e) => {
        e.preventDefault();
        send(
          "/api/tickets/" + id + "/work-order",
          {
            action: "assign",
            technicianId: selected,
            note: new FormData(e.currentTarget).get("note"),
          },
          "/manager/tickets/" + id,
        );
      }}
    >
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <Wrench className="size-4 text-blue-600" />
        انتخاب تکنسین
      </h2>
      <div className="space-y-2.5">
        {crew.map((t) => (
          <label
            key={t.userId}
            className={
              "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 " +
              (selected === t.userId
                ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                : "border-slate-200")
            }
          >
            <input
              type="radio"
              required
              name="tech"
              value={t.userId}
              checked={selected === t.userId}
              onChange={() => pick(t.userId)}
              className="size-4 accent-blue-600"
            />
            <span className="flex-1 text-sm font-semibold">
              {t.user.fullName}
              <span className="mt-1 block text-xs font-normal text-slate-500">
                {specialties[t.specialty]}
              </span>
            </span>
            <span
              dir="ltr"
              className="flex items-center gap-1 font-mono text-xs text-slate-600"
            >
              <Phone size={13} />
              {t.user.phoneNumber}
            </span>
          </label>
        ))}
      </div>
      <label className={label}>
        یادداشت مدیر (اختیاری)
        <textarea
          name="note"
          rows={3}
          className={inputStyle + " leading-6"}
          maxLength={500}
          placeholder="محل و زمان مراجعه را وارد کنید."
        />
      </label>
      {alert}
      <button disabled={busy || !selected} className={primary}>
        <Send size={17} />
        ارجاع تیکت و ارسال اعلان
      </button>
    </form>
  );
}

export function ReportForm({ id }: { id: number }) {
  const { send, busy, alert } = useSave();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const cost = normalizeDigits(String(values.get("cost"))).trim();
    send(
      "/api/tickets/" + id + "/work-order",
      {
        action: "report",
        actions: values.get("actions"),
        parts: values.get("parts"),
        costToman: /^\d+$/.test(cost) ? Number(cost) : null,
      },
      "",
    );
  }
  return (
    <form className={card + " space-y-4"} onSubmit={submit}>
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <Wrench size={17} className="text-blue-600" />
        گزارش تعمیر
      </h2>
      <label className={label}>
        شرح اقدامات انجام‌شده
        <textarea
          name="actions"
          className={inputStyle + " leading-6"}
          minLength={5}
          maxLength={1500}
          required
          rows={3}
        />
      </label>
      <label className={label}>
        قطعات مصرفی
        <textarea
          name="parts"
          className={inputStyle + " leading-6"}
          rows={2}
          maxLength={500}
          required
          placeholder="در صورت عدم مصرف، «بدون قطعه» بنویسید."
        />
      </label>
      <label className={label}>
        هزینه نهایی (تومان)
        <input
          name="cost"
          className={inputStyle}
          dir="ltr"
          inputMode="numeric"
          pattern="[0-9۰-۹٠-٩]+"
          maxLength={10}
          required
        />
      </label>
      {alert}
      <button disabled={busy} className={primary}>
        <Check size={18} />
        ثبت گزارش و ارسال به مدیر
      </button>
    </form>
  );
}

export function ConfirmButton({ id }: { id: number }) {
  const { send, busy, alert } = useSave();
  return (
    <div>
      {alert}
      <button
        disabled={busy}
        className={primary}
        onClick={() =>
          send("/api/tickets/" + id + "/work-order", { action: "confirm" }, "")
        }
      >
        <CheckCircle2 size={18} />
        تأیید تعمیر و بستن تیکت
      </button>
    </div>
  );
}
