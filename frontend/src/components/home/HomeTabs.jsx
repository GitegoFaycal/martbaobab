import { Handshake, LayoutGrid, Store, Users } from "lucide-react";
import { useRef } from "react";
import { useT } from "../../i18n";

export const HOME_TABS = ["market", "people", "dealers", "sectors"];
const ICONS = { market: Store, people: Users, dealers: Handshake, sectors: LayoutGrid };

// The landing page switch. One pill slides behind the four equal tabs; arrow
// keys, Home and End move between them.
export default function HomeTabs({ active, onChange }) {
  const t = useT();
  const list = useRef(null);
  const index = Math.max(0, HOME_TABS.indexOf(active));

  function handleKeyDown(event) {
    const last = HOME_TABS.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(HOME_TABS[next]);
    list.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  }

  return (
    <div ref={list} role="tablist" aria-label="LOCO" onKeyDown={handleKeyDown} className="relative grid w-full grid-cols-4 rounded-3xl border border-blue-100 bg-white p-1 shadow-sm sm:w-auto sm:rounded-full">
      <span
        aria-hidden="true"
        className="loco-tab-pill absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-[1.25rem] bg-linear-to-br from-loco-navy to-loco-navy-dark shadow-md shadow-blue-900/25 sm:rounded-full"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {HOME_TABS.map((key) => {
        const Icon = ICONS[key];
        const selected = active === key;
        return (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(key)}
            className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 py-2 text-[10px] min-[360px]:text-[11px] font-black uppercase tracking-tight sm:flex-row sm:gap-2 sm:rounded-full sm:px-5 sm:py-2.5 sm:text-sm sm:tracking-wide ${selected ? "text-white" : "text-loco-navy hover:text-loco-blue"}`}
          >
            <Icon size={18} className={`shrink-0 ${selected ? "loco-tab-icon text-loco-sky" : "text-loco-blue"}`} />
            <span className="max-w-full truncate">{t(`landing.${key}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
