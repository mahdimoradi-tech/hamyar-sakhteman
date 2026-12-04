import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "./LogoutButton";

interface MobileShellProps {
  title: string;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  showLogout?: boolean;
  headerExtra?: ReactNode;
  children: ReactNode;
}

export function MobileShell({
  title,
  subtitle,
  backHref,
  backLabel = "بازگشت",
  showLogout = false,
  headerExtra,
  children,
}: MobileShellProps) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {backHref && (
              <Link
                href={backHref}
                aria-label={backLabel}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
              >
                <ArrowRight className="h-5 w-5" />
              </Link>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900">
                {title}
              </h1>
              {subtitle && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerExtra}
            {showLogout && <LogoutButton variant="icon" />}
          </div>
        </div>
      </header>

      <main className="px-4 py-4">{children}</main>
    </div>
  );
}
