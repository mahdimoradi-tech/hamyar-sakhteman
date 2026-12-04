import { ArrowUpDown, Droplets, Flame, Zap, type LucideIcon } from "lucide-react";
import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  type TicketCategory,
} from "@/lib/constants";

export interface CategoryMeta {
  value: TicketCategory;
  label: string;
  Icon: LucideIcon;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const CATEGORY_META_MAP: Record<TicketCategory, CategoryMeta> = {
  ELEVATOR: {
    value: TICKET_CATEGORIES.ELEVATOR,
    label: TICKET_CATEGORY_LABELS.ELEVATOR,
    Icon: ArrowUpDown,
    bgClass: "bg-indigo-50",
    textClass: "text-indigo-700",
    borderClass: "border-indigo-200",
  },
  PLUMBING: {
    value: TICKET_CATEGORIES.PLUMBING,
    label: TICKET_CATEGORY_LABELS.PLUMBING,
    Icon: Droplets,
    bgClass: "bg-sky-50",
    textClass: "text-sky-700",
    borderClass: "border-sky-200",
  },
  ELECTRICAL: {
    value: TICKET_CATEGORIES.ELECTRICAL,
    label: TICKET_CATEGORY_LABELS.ELECTRICAL,
    Icon: Zap,
    bgClass: "bg-amber-50",
    textClass: "text-amber-700",
    borderClass: "border-amber-200",
  },
  BOILER_ROOM: {
    value: TICKET_CATEGORIES.BOILER_ROOM,
    label: TICKET_CATEGORY_LABELS.BOILER_ROOM,
    Icon: Flame,
    bgClass: "bg-rose-50",
    textClass: "text-rose-700",
    borderClass: "border-rose-200",
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORY_META_MAP.ELEVATOR,
  CATEGORY_META_MAP.PLUMBING,
  CATEGORY_META_MAP.ELECTRICAL,
  CATEGORY_META_MAP.BOILER_ROOM,
];

interface CategoryBadgeProps {
  category: string;
  className?: string;
}

export function CategoryBadge({
  category,
  className = "",
}: CategoryBadgeProps) {
  const key: TicketCategory =
    category in CATEGORY_META_MAP ? (category as TicketCategory) : "ELEVATOR";
  const meta = CATEGORY_META_MAP[key];
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${meta.borderClass} ${meta.bgClass} ${meta.textClass} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span>{meta.label}</span>
    </span>
  );
}
