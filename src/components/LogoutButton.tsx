"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface LogoutButtonProps {
  variant?: "icon" | "button";
  className?: string;
}

export function LogoutButton({
  variant = "icon",
  className = "",
}: LogoutButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogout() {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoading}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60 ${className}`}
      >
        <LogOut className="h-4 w-4" />
        <span>{isLoading ? "در حال خروج..." : "خروج از حساب کاربری"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      aria-label="خروج از سامانه"
      title="خروج از سامانه"
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-xs transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 ${className}`}
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}
