import { TICKET_CATEGORY_LABELS } from "./constants";

export const specialties: Record<string, string> = {
  ...TICKET_CATEGORY_LABELS,
  GENERAL: "تأسیسات عمومی",
};
export function amount(n: number) {
  return n.toLocaleString("fa-IR") + " تومان";
}
export const card =
  "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm";
export const inputStyle =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-normal text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export const primary =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-3 py-3.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50";
export const label = "block text-xs font-semibold text-slate-600";
export const codeStyle =
  "rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1E3A8A]";
