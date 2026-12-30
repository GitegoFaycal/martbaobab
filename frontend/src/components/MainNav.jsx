import { Briefcase, Handshake, LayoutGrid, Store, Users } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useT } from "../i18n";
import { activeTab, tabPath, TABS } from "../lib/tabs";

const ICONS = { market: Store, people: Users, dealers: Handshake, sectors: LayoutGrid, jobs: Briefcase };

// The site's one menu, on every page. A pill slides behind the current tab.
export default function MainNav({ className = "", onNavigate }) {
  const t = useT();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const active = activeTab(pathname, params);

  return (
    <nav aria-label={t("nav.main")} className={`relative grid grid-cols-5 rounded-3xl border border-blue-100 bg-white p-1 shadow-sm sm:rounded-full ${className}`}>
      {active && (
        <span
          aria-hidden="true"
          className="loco-tab-pill absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/5)] rounded-[1.25rem] bg-linear-to-br from-loco-navy to-loco-navy-dark shadow-md shadow-blue-900/25 sm:rounded-full"
          style={{ transform: `translateX(${TABS.indexOf(active) * 100}%)` }}
        />
      )}
      {TABS.map((key) => {
        const Icon = ICONS[key];
        const selected = active === key;
        return (
          <Link
            key={key}
            to={tabPath(key)}
            onClick={onNavigate}
            aria-current={selected ? "page" : undefined}
            className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.25rem] px-0.5 py-1.5 text-[10px] font-black tracking-tight min-[360px]:text-[11px] sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3 sm:py-2 sm:text-sm ${selected ? "text-white" : "text-loco-navy hover:text-loco-blue"}`}
          >
            <Icon size={17} className={`shrink-0 ${selected ? "loco-tab-icon text-loco-sky" : "text-loco-blue"}`} />
            <span className="max-w-full truncate">{key === "jobs" ? t("nav.jobs") : t(`landing.${key}`)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
