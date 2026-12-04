"use client";

import {
  AlertCircle,
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Home,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  PHONE_NUMBER_REGEX,
  ROLE_LABELS,
  ROLES,
  normalizeDigits,
  type UserRole,
} from "@/lib/constants";

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
  Icon: typeof Home;
}[] = [
  { value: ROLES.RESIDENT, label: ROLE_LABELS.RESIDENT, Icon: Home },
  { value: ROLES.MANAGER, label: ROLE_LABELS.MANAGER, Icon: ShieldCheck },
  { value: ROLES.TECHNICIAN, label: ROLE_LABELS.TECHNICIAN, Icon: Wrench },
];

const DEMO_ACCOUNTS: {
  title: string;
  subtitle: string;
  phoneNumber: string;
  password: string;
  role: UserRole;
  badge: string;
  badgeClass: string;
}[] = [
  {
    title: "مدیر ساختمان",
    subtitle: "مهدی مرادی",
    phoneNumber: "09120000001",
    password: "123456",
    role: ROLES.MANAGER,
    badge: "مدیر",
    badgeClass: "bg-blue-50 text-[#1E3A8A] border-blue-200",
  },
  {
    title: "ساکن تأییدشده",
    subtitle: "علی رضایی • واحد ۴۰۲",
    phoneNumber: "09120000002",
    password: "123456",
    role: ROLES.RESIDENT,
    badge: "تأییدشده",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    title: "ساکن در انتظار تأیید",
    subtitle: "امیرمحمد سلیمانی • واحد ۲۰۴",
    phoneNumber: "09120000005",
    password: "123456",
    role: ROLES.RESIDENT,
    badge: "تأییدنشده",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    title: "تکنسین فنی",
    subtitle: "حسین فنی‌کار",
    phoneNumber: "09120000006",
    password: "123456",
    role: ROLES.TECHNICIAN,
    badge: "اسپرینت ۲",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(ROLES.RESIDENT);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoOpen, setIsDemoOpen] = useState(false);

  function handleDemoFill(account: (typeof DEMO_ACCOUNTS)[number]) {
    setRole(account.role);
    setPhoneNumber(account.phoneNumber);
    setPassword(account.password);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedPhone = normalizeDigits(phoneNumber.trim());
    if (!PHONE_NUMBER_REGEX.test(normalizedPhone)) {
      setError("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.");
      return;
    }

    if (!password) {
      setError("لطفاً رمز عبور را وارد کنید.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: normalizedPhone,
          password,
          role,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "ورود به سامانه با خطا مواجه شد.");
        return;
      }

      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center px-5 py-8">
      {/* Brand Header */}
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3.5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] text-white shadow-md shadow-blue-600/20">
          <Building2 className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          همیار ساختمان
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          سامانه هوشمند مدیریت خدمات فنی و نگهداری مجتمع
        </p>
      </div>

      {/* Main Login Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        {/* 3-Way Segmented Role Selector */}
        <div className="mb-5">
          <label className="mb-2 block text-xs font-semibold text-slate-600">
            ورود به عنوان
          </label>
          <div
            role="tablist"
            aria-label="انتخاب نقش کاربری"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          >
            {ROLE_OPTIONS.map(({ value, label, Icon }) => {
              const isActive = role === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setRole(value);
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-white text-[#2563EB] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Error Banner */}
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
          {/* Phone Number Input */}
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
                placeholder="09120000002"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(normalizeDigits(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-3.5 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
              />
            </div>
          </div>

          {/* Password Input */}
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
                autoComplete="current-password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pr-10 pl-10 text-left text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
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
                <span>در حال بررسی...</span>
              </>
            ) : (
              <span>ورود به سامانه</span>
            )}
          </button>
        </form>

        {/* Registration Link */}
        <div className="mt-5 border-t border-slate-100 pt-4 text-center">
          <Link
            href="/register"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            <span>ساکن جدید هستید؟</span>
            <span className="underline underline-offset-4">ثبت‌نام واحد</span>
          </Link>
        </div>
      </div>

      {/* Collapsible Demo Helper Box */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/80 shadow-xs">
        <button
          type="button"
          onClick={() => setIsDemoOpen((prev) => !prev)}
          aria-expanded={isDemoOpen}
          className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>راهنمای ورود سریع (حساب‌های دمو)</span>
          </span>
          {isDemoOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {isDemoOpen && (
          <div className="space-y-2 border-t border-slate-100 px-3.5 py-3">
            <p className="text-[11px] text-slate-500">
              برای تکمیل خودکار فرم ورود، یکی از حساب‌های زیر را لمس کنید (رمز
              همه حساب‌ها: <span dir="ltr" className="font-mono font-semibold">123456</span>):
            </p>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.phoneNumber}
                  type="button"
                  onClick={() => handleDemoFill(account)}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-right transition-colors hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      {account.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {account.subtitle} •{" "}
                      <span dir="ltr" className="font-mono">
                        {account.phoneNumber}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${account.badgeClass}`}
                  >
                    {account.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
