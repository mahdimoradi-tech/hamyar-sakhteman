"use client";

import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ClipboardList,
  FileImage,
  FilePlus2,
  Film,
  Loader2,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { BottomNav, type BottomNavItem } from "@/components/BottomNav";
import { CATEGORY_LIST, CategoryBadge } from "@/components/CategoryBadge";
import { MobileShell } from "@/components/MobileShell";
import { NotificationCenter } from "@/components/NotificationCenter";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ALLOWED_UPLOAD_MIME_MAP,
  MAX_UPLOAD_SIZE_BYTES,
  TICKET_CATEGORIES,
  formatPersianDateTime,
  normalizeDigits,
  type AllowedUploadMime,
  type TicketCategory,
} from "@/lib/constants";

export interface ResidentUnitInfo {
  id: number;
  unitNumber: string;
  floor: number;
  blockName: string;
}

export interface ResidentTicketItem {
  id: number;
  trackingCode: string;
  title: string;
  category: string;
  description: string;
  status: string;
  createdAt: string;
  unit: ResidentUnitInfo;
  attachments: {
    id: number;
    fileUrl: string;
    fileType: string;
    uploadedAt: string;
  }[];
}

interface ResidentPortalProps {
  residentName: string;
  unit: ResidentUnitInfo | null;
  initialTickets: ResidentTicketItem[];
  initialTab?: "submit" | "tickets";
}

type ResidentTab = "submit" | "tickets";

export function ResidentPortal({
  residentName,
  unit,
  initialTickets,
  initialTab = "submit",
}: ResidentPortalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ResidentTab>(initialTab);
  const [tickets, setTickets] = useState<ResidentTicketItem[]>(initialTickets);
  const [isRefreshingTickets, setIsRefreshingTickets] = useState(false);

  // Tracking-code search states
  const [trackingQuery, setTrackingQuery] = useState("");
  const [isSearchingTracking, setIsSearchingTracking] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  // Form states
  const [category, setCategory] = useState<TicketCategory>(
    TICKET_CATEGORIES.ELEVATOR
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const navItems: BottomNavItem<ResidentTab>[] = useMemo(
    () => [
      { id: "submit", label: "ثبت تیکت", Icon: FilePlus2 },
      {
        id: "tickets",
        label: "تیکت‌های من",
        Icon: ClipboardList,
        badgeCount: tickets.length > 0 ? tickets.length : undefined,
      },
    ],
    [tickets.length]
  );

  function clearSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setError("حجم فایل انتخاب‌شده بیشتر از ۱۰ مگابایت است.");
      event.target.value = "";
      return;
    }

    const mime = file.type.toLowerCase();
    if (!(mime in ALLOWED_UPLOAD_MIME_MAP)) {
      setError(
        "فرمت فایل مجاز نیست. فقط تصاویر JPG، PNG، WEBP یا ویدئوی MP4 مجاز است."
      );
      event.target.value = "";
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function refreshTickets() {
    if (isRefreshingTickets) return;
    setIsRefreshingTickets(true);
    try {
      const response = await fetch("/api/tickets", { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.tickets)) {
          setTickets(data.tickets);
        }
      }
    } finally {
      setIsRefreshingTickets(false);
    }
  }

  async function handleTrackSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSearchingTracking) return;

    setTrackingError(null);
    const normalizedCode = normalizeDigits(trackingQuery).trim().toUpperCase();

    if (!normalizedCode) {
      setTrackingError("لطفاً کد رهگیری تیکت را وارد کنید.");
      return;
    }

    setIsSearchingTracking(true);
    try {
      const response = await fetch(
        `/api/tickets/track/${encodeURIComponent(normalizedCode)}`,
        { cache: "no-store" }
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setTrackingError(data.error ?? "تیکتی با این کد رهگیری یافت نشد.");
        return;
      }

      if (data.ticket?.id) {
        router.push(`/resident/tickets/${data.ticket.id}`);
      } else {
        setTrackingError("اطلاعات تیکت یافت نشد.");
      }
    } catch {
      setTrackingError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSearchingTracking(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3) {
      setError("عنوان خرابی باید حداقل ۳ کاراکتر باشد.");
      return;
    }

    if (trimmedDescription.length < 5) {
      setError("توضیحات مشکل باید حداقل ۵ کاراکتر باشد.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("title", trimmedTitle);
      formData.append("description", trimmedDescription);
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const response = await fetch("/api/tickets", {
        method: "POST",
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "ثبت تیکت با خطا مواجه شد.");
        return;
      }

      router.push(`/resident/tickets/success/${data.trackingCode}`);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedFileType = selectedFile
    ? ALLOWED_UPLOAD_MIME_MAP[
        selectedFile.type.toLowerCase() as AllowedUploadMime
      ]?.fileType
    : null;

  const formattedFileSizeMb = selectedFile
    ? (selectedFile.size / (1024 * 1024)).toFixed(2)
    : null;

  return (
    <MobileShell
      title={residentName}
      showLogout
      headerExtra={<NotificationCenter role="RESIDENT" />}
      subtitle={
        unit ? (
          <>
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
              <Building2 className="h-3 w-3 text-[#2563EB]" />
              <span>واحد {unit.unitNumber}</span>
            </span>
            <span className="text-[11px] text-slate-400">
              {unit.blockName} • طبقه {unit.floor}
            </span>
          </>
        ) : (
          <span>پنل ساکن</span>
        )
      }
    >
      {activeTab === "submit" ? (
        <section className="space-y-4 pb-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="mb-4">
              <h2 className="text-sm font-bold text-slate-900">
                ثبت درخواست خرابی و تعمیرات
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                دسته‌بندی مشکل را انتخاب کرده و جزئیات خرابی را ثبت کنید.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-5 font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Category Chips */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  دسته‌بندی خرابی
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {CATEGORY_LIST.map(({ value, label, Icon }) => {
                    const isSelected = category === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setCategory(value)}
                        aria-pressed={isSelected}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-right text-xs font-semibold transition-all ${
                          isSelected
                            ? "border-[#2563EB] bg-blue-50/80 text-[#1E3A8A] ring-2 ring-blue-500/15"
                            : "border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-white"
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? "bg-[#2563EB] text-white"
                              : "bg-white text-slate-500 shadow-2xs"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="ticket-title"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  عنوان خرابی
                </label>
                <input
                  id="ticket-title"
                  name="title"
                  type="text"
                  maxLength={120}
                  placeholder="مثلاً: صدای غیرعادی موتور آسانسور"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="ticket-description"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  توضیحات مشکل
                </label>
                <textarea
                  id="ticket-description"
                  name="description"
                  rows={4}
                  maxLength={2000}
                  placeholder="موقعیت دقیق و شرح کامل مشکل را بنویسید..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>

              {/* Media Upload Box */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  پیوست تصویر یا ویدئو{" "}
                  <span className="font-normal text-slate-400">(اختیاری)</span>
                </label>

                <input
                  ref={fileInputRef}
                  id="ticket-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                {!selectedFile ? (
                  <label
                    htmlFor="ticket-file"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition-colors hover:border-[#2563EB] hover:bg-blue-50/30"
                  >
                    <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                      <UploadCloud className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">
                      بارگذاری عکس یا ویدئو
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500">
                      فرمت‌های مجاز: JPG، PNG، WEBP یا MP4 (حداکثر ۱۰ مگابایت)
                    </span>
                  </label>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                    {previewUrl && selectedFileType === "IMAGE" && (
                      <div className="relative bg-slate-900/5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewUrl}
                          alt="پیش‌نمایش تصویر پیوست"
                          className="max-h-56 w-full object-contain"
                        />
                      </div>
                    )}
                    {previewUrl && selectedFileType === "VIDEO" && (
                      <div className="bg-black">
                        <video
                          src={previewUrl}
                          controls
                          playsInline
                          className="max-h-56 w-full"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {selectedFileType === "VIDEO" ? (
                          <Film className="h-4 w-4 shrink-0 text-[#2563EB]" />
                        ) : (
                          <FileImage className="h-4 w-4 shrink-0 text-[#2563EB]" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {selectedFile.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formattedFileSizeMb} مگابایت
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={clearSelectedFile}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>در حال ثبت درخواست...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>ثبت درخواست</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </section>
      ) : (
        <section className="space-y-3 pb-4">
          {/* Tracking-Code Search Card (PB07) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <label
              htmlFor="tracking-code-search"
              className="mb-2 block text-xs font-bold text-slate-900"
            >
              پیگیری با کد رهگیری
            </label>
            <form onSubmit={handleTrackSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="tracking-code-search"
                  type="text"
                  dir="ltr"
                  value={trackingQuery}
                  onChange={(e) => {
                    setTrackingQuery(e.target.value);
                    if (trackingError) setTrackingError(null);
                  }}
                  placeholder="HS-1405-1286"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-3 text-left font-mono text-xs font-semibold text-slate-900 uppercase placeholder:font-mono placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSearchingTracking}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSearchingTracking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>پیگیری</span>
                )}
              </button>
            </form>

            {trackingError && (
              <div
                role="alert"
                className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span>{trackingError}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <h2 className="text-sm font-bold text-slate-900">تیکت‌های من</h2>
              <p className="text-[11px] text-slate-500">
                {tickets.length} درخواست ثبت‌شده
              </p>
            </div>
            <button
              type="button"
              onClick={refreshTickets}
              disabled={isRefreshingTickets}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isRefreshingTickets ? "animate-spin" : ""
                }`}
              />
              <span>بروزرسانی</span>
            </button>
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <ClipboardList className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                هنوز تیکتی ثبت نکرده‌اید
              </p>
              <p className="mt-1 text-xs text-slate-500">
                برای گزارش خرابی، از بخش ثبت تیکت اقدام کنید.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("submit")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>ثبت تیکت جدید</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => {
                const attachment = ticket.attachments[0];

                return (
                  <Link
                    key={ticket.id}
                    href={`/resident/tickets/${ticket.id}`}
                    className="block rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-blue-300 active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="ltr"
                        className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700"
                      >
                        {ticket.trackingCode}
                      </span>
                      <StatusBadge status={ticket.status} />
                    </div>

                    <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                      {ticket.title}
                    </h3>

                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">
                      {ticket.description}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CategoryBadge category={ticket.category} />
                        {attachment && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            <Paperclip className="h-3 w-3" />
                            <span>
                              {attachment.fileType === "VIDEO"
                                ? "ویدئو"
                                : "تصویر"}
                            </span>
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatPersianDateTime(ticket.createdAt)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-2.5">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                        <span>پیگیری وضعیت</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      <BottomNav
        items={navItems}
        activeId={activeTab}
        onSelect={(tab) => {
          setActiveTab(tab);
          if (tab === "tickets") {
            void refreshTickets();
          }
        }}
      />
    </MobileShell>
  );
}
