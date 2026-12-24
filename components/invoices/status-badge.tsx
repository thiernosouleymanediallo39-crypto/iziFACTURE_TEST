import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import { cn } from "@/lib/utils";

interface StatusConfig {
  label: string;
  badgeClass: string;
  dotClass: string;
  contourRgb: string;
  activeBorderClass: string;
  isDelivered: boolean;
}

export const STATUS_CONFIG: Record<InvoiceDisplayStatus, StatusConfig> = {
  draft: {
    label: "Brouillon",
    badgeClass:
      "bg-[#F3F4F6] text-[#4B5563] ring-1 ring-inset ring-[#6B7280]/15",
    dotClass: "bg-[#6B7280]",
    contourRgb: "107, 114, 128",
    activeBorderClass: "border-[#6B7280]/40 ring-2 ring-[#6B7280]/12",
    isDelivered: false,
  },
  sent: {
    label: "Envoyée",
    badgeClass:
      "bg-[#FEF9E7] text-[#B45309] ring-1 ring-inset ring-[#D97706]/18",
    dotClass: "bg-[#EAB308]",
    contourRgb: "217, 119, 6",
    activeBorderClass: "border-[#D97706]/45 ring-2 ring-[#D97706]/12",
    isDelivered: false,
  },
  paid_delivered: {
    label: "Payé Livré",
    badgeClass:
      "bg-[#E6F7ED] text-[#15803D] ring-1 ring-inset ring-[#16A34A]/18",
    dotClass: "bg-[#16A34A]",
    contourRgb: "22, 163, 74",
    activeBorderClass: "border-[#16A34A]/45 ring-2 ring-[#16A34A]/12",
    isDelivered: true,
  },
  paid_not_delivered: {
    label: "Payé non Livré",
    badgeClass:
      "bg-[#EFF5FF] text-[#1D4ED8] ring-1 ring-inset ring-[#2563EB]/18",
    dotClass: "bg-[#2563EB]",
    contourRgb: "37, 99, 235",
    activeBorderClass: "border-[#2563EB]/45 ring-2 ring-[#2563EB]/12",
    isDelivered: false,
  },
  partial_delivered: {
    label: "Acompte · Livré",
    badgeClass:
      "bg-[#F3EFFE] text-[#6D28D9] ring-1 ring-inset ring-[#7C3AED]/18",
    dotClass: "bg-[#7C3AED]",
    contourRgb: "124, 58, 237",
    activeBorderClass: "border-[#7C3AED]/45 ring-2 ring-[#7C3AED]/12",
    isDelivered: true,
  },
  partial_not_delivered: {
    label: "Acompte · non Livré",
    badgeClass:
      "bg-[#ECFEFF] text-[#0E7490] ring-1 ring-inset ring-[#0891B2]/18",
    dotClass: "bg-[#0891B2]",
    contourRgb: "8, 145, 178",
    activeBorderClass: "border-[#0891B2]/45 ring-2 ring-[#0891B2]/12",
    isDelivered: false,
  },
  delivered_not_paid: {
    label: "Livré non Payé",
    badgeClass:
      "bg-[#FFF2E6] text-[#C2410C] ring-1 ring-inset ring-[#EA580C]/18",
    dotClass: "bg-[#EA580C]",
    contourRgb: "234, 88, 12",
    activeBorderClass: "border-[#EA580C]/45 ring-2 ring-[#EA580C]/12",
    isDelivered: true,
  },
  overdue: {
    label: "En retard",
    badgeClass:
      "bg-[#FDECEC] text-[#C81E1E] ring-1 ring-inset ring-[#DC2626]/18",
    dotClass: "bg-[#DC2626]",
    contourRgb: "220, 38, 38",
    activeBorderClass: "border-[#DC2626]/45 ring-2 ring-[#DC2626]/12",
    isDelivered: false,
  },
  cancelled: {
    label: "Annulée",
    badgeClass:
      "bg-[#F3F4F6] text-[#6B7280] line-through ring-1 ring-inset ring-[#9CA3AF]/20",
    dotClass: "bg-[#9CA3AF]",
    contourRgb: "156, 163, 175",
    activeBorderClass: "border-[#9CA3AF]/45 ring-2 ring-[#9CA3AF]/12",
    isDelivered: false,
  },
};

export const STATUS_OPTIONS: Array<{
  value: InvoiceDisplayStatus;
  label: string;
  dotClass: string;
}> = [
  { value: "draft", label: STATUS_CONFIG.draft.label, dotClass: STATUS_CONFIG.draft.dotClass },
  { value: "sent", label: STATUS_CONFIG.sent.label, dotClass: STATUS_CONFIG.sent.dotClass },
  {
    value: "paid_delivered",
    label: STATUS_CONFIG.paid_delivered.label,
    dotClass: STATUS_CONFIG.paid_delivered.dotClass,
  },
  {
    value: "paid_not_delivered",
    label: STATUS_CONFIG.paid_not_delivered.label,
    dotClass: STATUS_CONFIG.paid_not_delivered.dotClass,
  },
  {
    value: "partial_delivered",
    label: STATUS_CONFIG.partial_delivered.label,
    dotClass: STATUS_CONFIG.partial_delivered.dotClass,
  },
  {
    value: "partial_not_delivered",
    label: STATUS_CONFIG.partial_not_delivered.label,
    dotClass: STATUS_CONFIG.partial_not_delivered.dotClass,
  },
  {
    value: "delivered_not_paid",
    label: STATUS_CONFIG.delivered_not_paid.label,
    dotClass: STATUS_CONFIG.delivered_not_paid.dotClass,
  },
  { value: "overdue", label: STATUS_CONFIG.overdue.label, dotClass: STATUS_CONFIG.overdue.dotClass },
  { value: "cancelled", label: STATUS_CONFIG.cancelled.label, dotClass: STATUS_CONFIG.cancelled.dotClass },
];

interface StatusBadgeProps {
  status: InvoiceDisplayStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full px-3 py-1 text-[12px] font-medium leading-none whitespace-nowrap transition-transform duration-150 hover:scale-[1.03]",
        cfg.badgeClass,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
