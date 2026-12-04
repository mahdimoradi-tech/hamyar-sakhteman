import {
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/lib/constants";

interface StatusBadgeProps {
  status: string;
  prefix?: string;
  variant?: "soft" | "solid";
  className?: string;
}

const SOFT_STYLES: Record<TicketStatus, string> = {
  RECEIVED: "border-blue-200 bg-blue-50 text-[#2563EB]",
  IN_REVIEW: "border-amber-200 bg-amber-50 text-amber-800",
  RESOLVED: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const SOLID_STYLES: Record<TicketStatus, string> = {
  RECEIVED: "border-[#2563EB] bg-[#2563EB] text-white",
  IN_REVIEW: "border-amber-500 bg-amber-500 text-white",
  RESOLVED: "border-emerald-500 bg-emerald-500 text-white",
};

const DOT_STYLES: Record<TicketStatus, string> = {
  RECEIVED: "bg-[#2563EB]",
  IN_REVIEW: "bg-amber-500",
  RESOLVED: "bg-emerald-500",
};

export function StatusBadge({
  status,
  prefix = "",
  variant = "soft",
  className = "",
}: StatusBadgeProps) {
  const normalizedStatus: TicketStatus =
    status in TICKET_STATUSES ? (status as TicketStatus) : "RECEIVED";

  const label = TICKET_STATUS_LABELS[normalizedStatus] ?? status;
  const styleMap = variant === "solid" ? SOLID_STYLES : SOFT_STYLES;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${styleMap[normalizedStatus]} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          variant === "solid" ? "bg-white" : DOT_STYLES[normalizedStatus]
        }`}
      />
      <span>
        {prefix}
        {label}
      </span>
    </span>
  );
}
