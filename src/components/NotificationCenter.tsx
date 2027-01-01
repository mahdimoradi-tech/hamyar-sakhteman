"use client";

import {
  Bell,
  BellRing,
  CheckCheck,
  ChevronLeft,
  FilePlus2,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { ROLES, formatPersianDateTime, type UserRole } from "@/lib/constants";

export interface NotificationItem {
  id: number;
  ticketId: number | null;
  type: "NEW_TICKET" | "STATUS_CHANGED" | string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationCenterProps {
  role: UserRole;
}

const POLL_INTERVAL_MS = 5000;
const TOAST_DURATION_MS = 7000;

function formatRelativePersianTime(dateInput: string): string {
  const date = new Date(dateInput);
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) {
    return "همین الان";
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} دقیقه پیش`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `${diffHours} ساعت پیش`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return "دیروز";
  }
  if (diffDays < 7) {
    return `${diffDays} روز پیش`;
  }

  return formatPersianDateTime(date);
}

const emptySubscribe = () => () => {};

export function NotificationCenter({ role }: NotificationCenterProps) {
  const router = useRouter();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [activeToast, setActiveToast] = useState<NotificationItem | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const hasHydratedRef = useRef(false);
  const lastSeenIdRef = useRef<number>(0);
  const isFetchingRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (toastClearRef.current) clearTimeout(toastClearRef.current);
    };
  }, []);

  const dismissToast = useCallback(() => {
    setToastVisible(false);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    if (toastClearRef.current) {
      clearTimeout(toastClearRef.current);
    }
    toastClearRef.current = setTimeout(() => {
      setActiveToast(null);
      toastClearRef.current = null;
    }, 220);
  }, []);

  const showToast = useCallback(
    (item: NotificationItem) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (toastClearRef.current) clearTimeout(toastClearRef.current);

      setActiveToast(item);
      requestAnimationFrame(() => {
        setToastVisible(true);
      });

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        try {
          new window.Notification(item.title, {
            body: item.message,
            dir: "rtl",
            lang: "fa",
            tag: `hs-notif-${item.id}`,
          });
        } catch {
          // Ignore browser notification restrictions (e.g., mobile WebView)
        }
      }

      toastTimerRef.current = setTimeout(() => {
        dismissToast();
      }, TOAST_DURATION_MS);
    },
    [dismissToast]
  );

  const getTicketHref = useCallback(
    (ticketId: number | null) => {
      if (!ticketId) return null;
      if (role === ROLES.TECHNICIAN) return `/technician/tickets/${ticketId}`;
      return role === ROLES.MANAGER
        ? `/manager/tickets/${ticketId}`
        : `/resident/tickets/${ticketId}`;
    },
    [role]
  );

  const fetchNotifications = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;

      const data = await response.json().catch(() => null);
      if (!data || !Array.isArray(data.notifications)) return;

      const nextList: NotificationItem[] = data.notifications;
      const nextUnread =
        typeof data.unreadCount === "number"
          ? data.unreadCount
          : nextList.filter((item) => !item.isRead).length;

      const maxId = nextList.reduce(
        (highest, item) => (item.id > highest ? item.id : highest),
        lastSeenIdRef.current
      );

      if (!hasHydratedRef.current) {
        hasHydratedRef.current = true;
        lastSeenIdRef.current = maxId;
      } else {
        const newestUnread = nextList
          .filter((item) => !item.isRead && item.id > lastSeenIdRef.current)
          .sort((a, b) => b.id - a.id)[0];

        lastSeenIdRef.current = maxId;

        if (newestUnread) {
          showToast(newestUnread);
        }
      }

      setNotifications(nextList);
      setUnreadCount(nextUnread);
    } catch {
      // Silently ignore transient polling errors
    } finally {
      isFetchingRef.current = false;
      setIsLoadingInitial(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchNotifications();

    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      try {
        const response = await fetch(`/api/notifications/${item.id}/read`, {
          method: "PATCH",
        });
        if (response.ok) {
          const data = await response.json().catch(() => null);
          if (data && typeof data.unreadCount === "number") {
            setUnreadCount(data.unreadCount);
          }
        }
      } catch {
        // Keep optimistic state; next poll will reconcile
      }
    }

    dismissToast();
    setIsOpen(false);

    const href = getTicketHref(item.ticketId);
    if (href) {
      router.push(href);
    }
  }

  async function handleMarkAllRead() {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);

    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
      });
      if (response.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch {
      // Ignore network errors; user can retry
    } finally {
      setIsMarkingAll(false);
    }
  }

  function handleToggleDrawer() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      void fetchNotifications();
    }
  }

  const toastPortal =
    isMounted && activeToast
      ? createPortal(
          <div
            role="status"
            aria-live="polite"
            className={`fixed inset-x-0 top-3 z-50 mx-auto max-w-md px-3 transition-all duration-200 ease-out ${
              toastVisible
                ? "translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-4 opacity-0"
            }`}
          >
            <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200/90 bg-white p-3.5 shadow-lg shadow-slate-900/10 ring-1 ring-blue-500/10">
              <button
                type="button"
                onClick={() => void handleNotificationClick(activeToast)}
                className="flex min-w-0 flex-1 items-start gap-3 text-right"
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    activeToast.type === "NEW_TICKET"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-blue-100 text-[#2563EB]"
                  }`}
                >
                  {activeToast.type === "NEW_TICKET" ? (
                    <BellRing className="h-4 w-4" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                    <p className="truncate text-xs font-bold text-slate-900">
                      {activeToast.title}
                    </p>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-600">
                    {activeToast.message}
                  </p>
                  {activeToast.ticketId && (
                    <span className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2563EB]">
                      <span>مشاهده تیکت</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="بستن اعلان"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  const drawerPortal =
    isMounted && isOpen
      ? createPortal(
          <div className="fixed inset-0 z-40 mx-auto max-w-md">
            {/* Backdrop */}
            <button
              type="button"
              aria-label="بستن پنل اعلان‌ها"
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            />

            {/* Slide-down Notification Drawer */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="اعلان‌ها"
              className="relative z-10 mx-3 mt-16 flex max-h-[75dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      اعلان‌ها
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {unreadCount > 0
                        ? `${unreadCount} اعلان خوانده‌نشده`
                        : "همه اعلان‌ها خوانده شده‌اند"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    disabled={isMarkingAll || unreadCount === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2563EB] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                  >
                    {isMarkingAll ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCheck className="h-3.5 w-3.5" />
                    )}
                    <span>خواندن همه</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="بستن"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain">
                {isLoadingInitial && notifications.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                    <span>در حال دریافت اعلان‌ها...</span>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                      <Bell className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700">
                      اعلانی وجود ندارد
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      تغییرات وضعیت و هشدارهای جدید اینجا نمایش داده می‌شوند.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {notifications.map((item) => {
                      const isNewTicket = item.type === "NEW_TICKET";
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => void handleNotificationClick(item)}
                            className={`flex w-full items-start gap-3 px-4 py-3.5 text-right transition-colors ${
                              item.isRead
                                ? "bg-white hover:bg-slate-50"
                                : "bg-blue-50/60 hover:bg-blue-50"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isNewTicket
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-blue-100 text-[#2563EB]"
                              }`}
                            >
                              {isNewTicket ? (
                                <FilePlus2 className="h-4 w-4" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {!item.isRead && (
                                    <span
                                      aria-label="خوانده‌نشده"
                                      className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]"
                                    />
                                  )}
                                  <span
                                    className={`truncate text-xs ${
                                      item.isRead
                                        ? "font-semibold text-slate-700"
                                        : "font-bold text-slate-900"
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                </div>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  {formatRelativePersianTime(item.createdAt)}
                                </span>
                              </div>

                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {item.message}
                              </p>

                              {item.ticketId && (
                                <span className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2563EB]">
                                  <span>باز کردن تیکت</span>
                                  <ChevronLeft className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={handleToggleDrawer}
        aria-label={
          unreadCount > 0
            ? `اعلان‌ها (${unreadCount} خوانده‌نشده)`
            : "اعلان‌ها"
        }
        aria-expanded={isOpen}
        title="اعلان‌ها"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1 -left-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {toastPortal}
      {drawerPortal}
    </>
  );
}
