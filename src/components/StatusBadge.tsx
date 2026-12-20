import {
  TICKET_STATUSES,
  TICKET_STATUS_BADGE_STYLES,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/lib/constants";

interface StatusBadgeProps {
  status: string;
  prefix?: string;
  variant?: "soft" | "solid";
  className?: string;
}

export function StatusBadge({
  status,
  prefix = "",
  variant = "soft",
  className = "",
}: StatusBadgeProps) {
  const normalizedStatus: TicketStatus =
    status in TICKET_STATUSES ? (status as TicketStatus) : "RECEIVED";

  const label = TICKET_STATUS_LABELS[normalizedStatus] ?? status;
  const styles = TICKET_STATUS_BADGE_STYLES[normalizedStatus];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
        variant === "solid" ? styles.solid : styles.soft
      } ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          variant === "solid" ? "bg-white" : styles.dot
        }`}
      />
      <span>
        {prefix}
        {label}
      </span>
    </span>
  );
}
