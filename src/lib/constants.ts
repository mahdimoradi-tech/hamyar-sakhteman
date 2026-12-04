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
  RESOLVED: "RESOLVED",
} as const;

export type TicketStatus =
  (typeof TICKET_STATUSES)[keyof typeof TICKET_STATUSES];

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  RECEIVED: "دریافت‌شده",
  IN_REVIEW: "در حال بررسی",
  RESOLVED: "حل‌شده",
};
