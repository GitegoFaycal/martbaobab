import { ArrowLeft, Briefcase, Store, Users } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { buildQuery } from "../../api/api";
import useFetch from "../../hooks/useFetch";
import { useT } from "../../i18n";
import { EMPTY_LOCATION } from "../../lib/locations";
import { Button, Container, Message, Spinner } from "../ui";

const WIDTH = 100;
const HEIGHT = 78;
const activity = (area) => area.shops + area.people + area.jobs;

// Places the areas by their real coordinates, then nudges neighbours apart so
// bubbles and names stay readable where sectors are small and close together.
function layOut(areas) {
  if (!areas.length) return [];
  const lats = areas.map((a) => a.lat);
  const lngs = areas.map((a) => a.lng);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const scale = Math.min((WIDTH - 24) / (east - west || 1), (HEIGHT - 20) / (north - south || 1));
  const most = Math.max(1, ...areas.map(activity));
  const spots = areas.map((area) => ({
    ...area,
    total: activity(area),
    r: activity(area) ? 3 + 3.2 * Math.sqrt(activity(area) / most) : 1.5,
    x: WIDTH / 2 + (area.lng - (west + east) / 2) * scale,
    y: HEIGHT / 2 - 1 - (area.lat - (south + north) / 2) * scale,
  }));

  for (let round = 0; round < 200; round += 1) {
    for (let i = 0; i < spots.length; i += 1) {
      for (let j = i + 1; j < spots.length; j += 1) {
        const [a, b] = [spots[i], spots[j]];
        const dx = (b.x - a.x) * 0.62 || 0.01; // Names are wider than tall.
        const dy = b.y - a.y || 0.01;
        const gap = Math.hypot(dx, dy);
        const push = (a.r + b.r + 5.8 - gap) / 2;
        if (push <= 0) continue;
        a.x -= (dx / gap) * push * 0.5;
        b.x += (dx / gap) * push * 0.5;
        a.y -= (dy / gap) * push * 0.5;
        b.y += (dy / gap) * push * 0.5;
      }
    }
    for (const spot of spots) {
      spot.x = Math.min(WIDTH - 9, Math.max(9, spot.x));
      spot.y = Math.min(HEIGHT - 8, Math.max(8, spot.y));
    }
  }
  return spots;
}

// Pick a district, then a sector, and see who is active there.
export default function SectorsExplorer({ place, onPlaceChange, onOpen }) {
  const t = useT();
  const { district, sector } = place;
  const { data, loading, error } = useFetch(`/sectors${buildQuery({ district })}`);
  const ready = data && (data.district || "") === district;
  const spots = useMemo(() => (ready ? layOut(data.areas) : []), [ready, data]);
  const ranked = useMemo(() => [...spots].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)), [spots]);
  const selected = district ? spots.find((spot) => spot.name === sector) : null;
  const sum = (key) => (ready ? data.areas.reduce((total, area) => total + area[key], data.unplaced[key]) : 0);
  const shown = selected || { shops: sum("shops"), people: sum("people"), jobs: sum("jobs") };

  function choose(name) {
    if (!district) onPlaceChange({ ...EMPTY_LOCATION, district: name });
    else onPlaceChange({ ...EMPTY_LOCATION, district, sector: name === sector ? "" : name });
  }

  const stats = [
    { key: "shops", icon: Store, label: t("sectors.dealers"), open: () => onOpen("dealers") },
    { key: "people", icon: Users, label: t("sectors.people"), open: () => onOpen("people") },
    { key: "jobs", icon: Briefcase, label: t("sectors.jobs"), to: `/jobs${district ? buildQuery({ district }) : ""}` },
  ];
  const statClass = "flex flex-1 flex-col items-center rounded-2xl bg-white/10 px-2 py-3 text-center hover:bg-white/20";

  return (
    <Container className="py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-loco-navy sm:text-3xl">{district ? t("sectors.titleIn", { district }) : t("sectors.title")}</h2>
          <p className="mt-1 text-sm text-gray-600">{district ? t("sectors.textIn") : t("sectors.text")}</p>
        </div>
        {district && <Button variant="outline" size="sm" onClick={() => onPlaceChange({ ...EMPTY_LOCATION })}><ArrowLeft size={16} /> {t("sectors.allRwanda")}</Button>}
      </div>

      {error ? (
        <Message>{error}</Message>
      ) : !ready || loading ? (
        <Spinner label={t("common.loading")} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
          <div className="overflow-hidden rounded-3xl bg-linear-to-br from-loco-navy to-loco-navy-dark p-3 text-white shadow-lg sm:p-5">
            <div aria-live="polite" className="mb-2 border-b border-white/15 px-1 pb-4">
              <p className="text-lg font-black">{selected ? `${selected.name}, ${district}` : district || t("sectors.allRwanda")}</p>
              <div className="mt-3 flex gap-2">
                {stats.map(({ key, icon: Icon, label, open, to }) => {
                  const inside = <><Icon size={18} className="text-loco-sky" /><strong className="mt-1 text-xl font-black">{shown[key]}</strong><span className="text-xs text-white/80">{label}</span></>;
                  return to ? <Link key={key} to={to} className={statClass}>{inside}</Link> : <button key={key} type="button" onClick={open} className={statClass}>{inside}</button>;
                })}
              </div>
              {district && !selected && activity(data.unplaced) > 0 && <p className="mt-3 text-xs text-white/75">{t("sectors.unplaced", { count: activity(data.unplaced) })}</p>}
            </div>

            {/* The list beside the map offers the same choices to keyboards and screen readers. */}
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="block w-full select-none">
              {spots.map((spot, index) => {
                const on = spot === selected;
                return (
                  <g key={spot.name} onClick={() => choose(spot.name)} className="loco-bubble group cursor-pointer" style={{ animationDelay: `${index * 18}ms` }}>
                    <circle cx={spot.x} cy={spot.y} r={Math.max(5, spot.r + 1)} fill="transparent" />
                    {spot.total > 0 && <circle cx={spot.x} cy={spot.y} r={spot.r + 1.1} className="fill-loco-sky/25" />}
                    <circle cx={spot.x} cy={spot.y} r={spot.r} strokeWidth="0.4" className={on ? "fill-white stroke-loco-sky" : spot.total ? "fill-loco-sky stroke-white/60 group-hover:fill-white" : "fill-white/15 stroke-white/50 group-hover:fill-white/50"} />
                    {spot.total > 0 && <text x={spot.x} y={spot.y + 1} textAnchor="middle" className="fill-loco-navy-dark text-[2.8px] font-black">{spot.total}</text>}
                    <text x={spot.x} y={spot.y + spot.r + 3.4} textAnchor="middle" className={`text-[3px] font-bold sm:text-[2.1px] ${on ? "fill-loco-sky" : "fill-white"} ${spot.total || on ? "" : "hidden opacity-70 sm:block"}`}>{spot.name}</text>
                  </g>
                );
              })}
            </svg>
          </div>

          <ul className="flex max-h-[36rem] flex-col gap-2 overflow-y-auto pr-1">
            {ranked.map((spot) => (
              <li key={spot.name}>
                <button type="button" aria-pressed={district ? spot === selected : undefined} onClick={() => choose(spot.name)} className={`relative w-full overflow-hidden rounded-2xl border px-4 py-3 text-left ${spot === selected ? "border-loco-blue bg-white ring-2 ring-blue-200" : "border-blue-100 bg-white hover:border-loco-blue"}`}>
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-loco-sky/15" style={{ width: `${(100 * spot.total) / Math.max(1, ranked[0].total)}%` }} />
                  <span className="relative flex items-center justify-between gap-3">
                    <strong className="truncate text-loco-navy">{spot.name}</strong>
                    <span className="shrink-0 text-xs font-semibold text-gray-600">{spot.total ? t("sectors.active", { count: spot.total }) : t("sectors.beFirst")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Container>
  );
}
