import { useT } from "../i18n";

// Marks showcase content so nobody mistakes it for a real person or offer.
export default function DemoBadge({ show, className = "" }) {
  const t = useT();
  if (!show) return null;
  return <span className={`inline-flex shrink-0 rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-950 ${className}`}>{t("common.example")}</span>;
}
