"use client";

import type { LucideIcon } from "lucide-react";

export interface BottomNavItem<T extends string = string> {
  id: T;
  label: string;
  Icon: LucideIcon;
  badgeCount?: number;
}

interface BottomNavProps<T extends string> {
  items: BottomNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
}

export function BottomNav<T extends string>({
  items,
  activeId,
  onSelect,
}: BottomNavProps<T>) {
  return (
    <nav
      aria-label="ناوبری پایین"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-slate-200/90 bg-white/95 px-3 py-2 backdrop-blur-md"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ id, label, Icon, badgeCount }) => {
          const isActive = activeId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-blue-50/90 text-[#2563EB]"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {typeof badgeCount === "number" && badgeCount > 0 && (
                  <span className="absolute -top-1.5 -left-2.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
