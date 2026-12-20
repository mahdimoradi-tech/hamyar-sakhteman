export const ROLES = {
  RESIDENT: "RESIDENT",
  MANAGER: "MANAGER",
  TECHNICIAN: "TECHNICIAN",
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<UserRole, string> = {
  RESIDENT: "ساکن",
  MANAGER: "مدیر",
  TECHNICIAN: "تکنسین",
};

export const TICKET_CATEGORIES = {
  ELEVATOR: "ELEVATOR",
  PLUMBING: "PLUMBING",
  ELECTRICAL: "ELECTRICAL",
  BOILER_ROOM: "BOILER_ROOM",
} as const;

export type TicketCategory =
  (typeof TICKET_CATEGORIES)[keyof typeof TICKET_CATEGORIES];

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  ELEVATOR: "آسانسور",
  PLUMBING: "لوله‌کشی",
  ELECTRICAL: "برق",
  BOILER_ROOM: "موتورخانه",
};

export const TICKET_STATUSES = {
  RECEIVED: "RECEIVED",
  IN_REVIEW: "IN_REVIEW",
  TECHNICIAN_DISPATCHED: "TECHNICIAN_DISPATCHED",
  RESOLVED: "RESOLVED",
} as const;

export type TicketStatus =
  (typeof TICKET_STATUSES)[keyof typeof TICKET_STATUSES];

export const TICKET_STATUS_ORDER: readonly TicketStatus[] = [
  TICKET_STATUSES.RECEIVED,
  TICKET_STATUSES.IN_REVIEW,
  TICKET_STATUSES.TECHNICIAN_DISPATCHED,
  TICKET_STATUSES.RESOLVED,
] as const;

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  RECEIVED: "دریافت‌شده",
  IN_REVIEW: "در حال بررسی",
  TECHNICIAN_DISPATCHED: "اعزام تکنسین",
  RESOLVED: "حل‌شده",
};

export const TICKET_STATUS_BADGE_STYLES: Record<
  TicketStatus,
  { soft: string; solid: string; dot: string }
> = {
  RECEIVED: {
    soft: "border-blue-200 bg-blue-100 text-blue-700",
    solid: "border-blue-600 bg-blue-600 text-white",
    dot: "bg-blue-600",
  },
  IN_REVIEW: {
    soft: "border-amber-200 bg-amber-100 text-amber-800",
    solid: "border-amber-500 bg-amber-500 text-white",
    dot: "bg-amber-500",
  },
  TECHNICIAN_DISPATCHED: {
    soft: "border-indigo-200 bg-indigo-100 text-indigo-700",
    solid: "border-indigo-600 bg-indigo-600 text-white",
    dot: "bg-indigo-600",
  },
  RESOLVED: {
    soft: "border-emerald-200 bg-emerald-100 text-emerald-700",
    solid: "border-emerald-500 bg-emerald-500 text-white",
    dot: "bg-emerald-500",
  },
};

export const SESSION_COOKIE_NAME = "hs_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const PHONE_NUMBER_REGEX = /^09\d{9}$/;

export const ROLE_DASHBOARD_ROUTES: Record<UserRole, string> = {
  RESIDENT: "/resident",
  MANAGER: "/manager",
  TECHNICIAN: "/technician",
};

export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIME_MAP = {
  "image/jpeg": { ext: "jpg", fileType: "IMAGE" },
  "image/png": { ext: "png", fileType: "IMAGE" },
  "image/webp": { ext: "webp", fileType: "IMAGE" },
  "video/mp4": { ext: "mp4", fileType: "VIDEO" },
} as const;

export type AllowedUploadMime = keyof typeof ALLOWED_UPLOAD_MIME_MAP;
export type AttachmentFileType = "IMAGE" | "VIDEO";

export function formatPersianDateTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
