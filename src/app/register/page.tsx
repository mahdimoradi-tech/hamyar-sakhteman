"use client";

import {
  AlertCircle,
  ArrowRight,
  Building,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Hash,
  Info,
  Layers,
  Loader2,
  Lock,
  Phone,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PHONE_NUMBER_REGEX, normalizeDigits } from "@/lib/constants";

interface RegisteredSummary {
  fullName: string;
  phoneNumber: string;
  unitNumber: string;
  floor: number;
  blockName: string;
}

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [floor, setFloor] = useState("");
  const [blockName, setBlockName] = useState("بلوک A");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registered, setRegistered] = useState<RegisteredSummary | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const normalizedPhone = normalizeDigits(phoneNumber.trim());
    const normalizedUnit = normalizeDigits(unitNumber.trim());
    const normalizedFloor = normalizeDigits(floor.trim());
    const trimmedBlock = blockName.trim() || "بلوک A";

    if (trimmedName.length < 2) {
      setError("نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.");
      return;
    }

    if (!PHONE_NUMBER_REGEX.test(normalizedPhone)) {
      setError("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.");
      return;
    }

    if (!normalizedUnit) {
      setError("لطفاً شماره واحد مسکونی را وارد کنید.");
      return;
    }

    const parsedFloor = Number(normalizedFloor);
    if (normalizedFloor === "" || !Number.isInteger(parsedFloor)) {
      setError("لطفاً شماره طبقه را به صورت عدد صحیح وارد کنید.");
      return;
    }

    if (password.length < 6) {
      setError("رمز عبور باید حداقل ۶ کاراکتر باشد.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          phoneNumber: normalizedPhone,
          unitNumber: normalizedUnit,
          floor: parsedFloor,
          blockName: trimmedBlock,
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "ثبت‌نام با خطا مواجه شد.");
        return;
      }

      setRegistered({
        fullName: trimmedName,
        phoneNumber: normalizedPhone,
        unitNumber: normalizedUnit,
        floor: parsedFloor,
        blockName: trimmedBlock,
      });
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh px-5 py-6">
      {/* Top Header */}
      <header className="mb-5 flex items-center gap-3">
        <Link
          href="/login"
          aria-label="بازگشت به صفحه ورود"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <ArrowRight className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            ثبت‌نام و احراز هویت واحد
          </h1>
          <p className="text-xs text-slate-500">
            ایجاد حساب ساکن برای ثبت درخواست تعمیرات
          </p>
        </div>
      </header>

      {registered ? (
        /* Pending Approval Success State */
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
            <Clock className="h-8 w-8" />
          </div>

          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>ثبت‌نام با موفقیت انجام شد</span>
          </div>

          <h2 className="mt-2 text-lg font-bold text-slate-900">
            در انتظار تأیید مدیر ساختمان
          </h2>
          <p className="mt-2 text-xs leading-6 text-slate-600">
            اطلاعات واحد شما ثبت شد. پس از بررسی و تأیید مدیر ساختمان، امکان
            ورود به پنل ساکن و ثبت تیکت برای شما فعال خواهد شد.
          </p>

          <div className="mt-5 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-right text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">نام ساکن:</span>
              <span className="font-semibold text-slate-900">
                {registered.fullName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">شماره موبایل:</span>
              <span dir="ltr" className="font-mono font-semibold text-slate-900">
                {registered.phoneNumber}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">مشخصات واحد:</span>
              <span className="font-semibold text-slate-900">
                {registered.blockName} • واحد {registered.unitNumber} (طبقه{" "}
                {registered.floor})
              </span>
            </div>
          </div>

          <Link
            href="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#2563EB] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8]"
          >
            بازگشت به صفحه ورود
          </Link>
        </section>
      ) : (
        /* Registration Form Card */
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          {/* Info Badge */}
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/80 px-3.5 py-2.5 text-xs font-medium text-[#1E3A8A]">
            <Info className="h-4 w-4 shrink-0 text-[#2563EB]" />
            <span>پس از تأیید مدیر ساختمان فعال می‌شود</span>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-5 font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Full Name */}
            <div>
              <label
                htmlFor="fullName"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                نام و نام خانوادگی
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="مثلاً: محمد حسینی"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label
                htmlFor="phoneNumber"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                شماره موبایل
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  autoComplete="tel"
                  maxLength={11}
                  placeholder="09123456789"
                  value={phoneNumber}
                  onChange={(e) =>
                    setPhoneNumber(normalizeDigits(e.target.value))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-3.5 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>
            </div>

            {/* Unit Number & Floor */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="unitNumber"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  شماره واحد مسکونی
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="unitNumber"
                    name="unitNumber"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    placeholder="402"
                    value={unitNumber}
                    onChange={(e) =>
                      setUnitNumber(normalizeDigits(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-9 pl-3 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="floor"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  طبقه
                </label>
                <div className="relative">
                  <Layers className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="floor"
                    name="floor"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    placeholder="4"
                    value={floor}
                    onChange={(e) => setFloor(normalizeDigits(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-9 pl-3 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Block Name (Optional) */}
            <div>
              <label
                htmlFor="blockName"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                نام بلوک <span className="font-normal text-slate-400">(اختیاری)</span>
              </label>
              <div className="relative">
                <Building className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="blockName"
                  name="blockName"
                  type="text"
                  placeholder="بلوک A"
                  value={blockName}
                  onChange={(e) => setBlockName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                رمز عبور
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  autoComplete="new-password"
                  placeholder="حداقل ۶ کاراکتر"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-10 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>در حال ثبت‌نام...</span>
                </>
              ) : (
                <span>ثبت‌نام واحد</span>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#2563EB]"
            >
              <span>قبلاً ثبت‌نام کرده‌اید؟</span>
              <span className="text-[#2563EB] underline underline-offset-4">
                ورود به سامانه
              </span>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
