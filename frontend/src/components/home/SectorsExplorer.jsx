import { ArrowLeft, ArrowRight } from "lucide-react";
import { buildQuery } from "../../api/api";
import useFetch from "../../hooks/useFetch";
import { useT } from "../../i18n";
import { INDUSTRIES, INDUSTRY_ICONS } from "../../lib/industries";
import { EMPTY_LOCATION, locationLabel } from "../../lib/locations";
import { Button, Container, Message, Spinner } from "../ui";
import DealersFeed from "./DealersFeed";

const TONES = {
  top: "bg-linear-to-br from-loco-navy to-loco-navy-dark text-white shadow-lg",
  busy: "border border-blue-100 bg-white text-loco-navy shadow-sm",
  empty: "border border-dashed border-blue-200 bg-white/50 text-loco-navy",
};

// One business sector. The two busiest get a wide, dark tile.
function SectorTile({ industry, wide, delay, onOpen }) {
  const t = useT();
  const { key, dealers, names } = industry;
  const Icon = INDUSTRY_ICONS[key];
  const top = wide && dealers > 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(key)}
      style={{ animationDelay: `${delay}ms` }}
      className={`loco-tile group relative flex min-h-36 flex-col items-start overflow-hidden rounded-3xl p-4 text-left transition hover:-translate-y-1 hover:shadow-xl sm:p-5 ${TONES[top ? "top" : dealers ? "busy" : "empty"]} ${wide ? "col-span-2" : ""}`}
    >
      <Icon aria-hidden="true" strokeWidth={1.25} className={`absolute -bottom-5 -right-5 h-28 w-28 transition duration-500 group-hover:-rotate-6 group-hover:scale-110 ${top ? "text-white/10" : "text-loco-sky/15"}`} />
      <span className="flex w-full items-start justify-between">
        <span className={`grid h-10 w-10 place-items-center rounded-2xl ${top ? "bg-white/15 text-loco-sky" : "bg-loco-ice text-loco-blue"}`}><Icon size={20} /></span>
        {dealers > 0 && <strong className="text-3xl font-black leading-none">{dealers}</strong>}
      </span>
      <strong className="relative mt-auto pt-4 text-base font-black leading-tight sm:text-lg">{t(`industries.${key}`)}</strong>
      <span className={`relative mt-1 line-clamp-2 text-xs ${top ? "text-white/80" : "text-gray-600"}`}>{dealers ? names.join(" · ") : t("sectors.beFirst")}</span>
    </button>
  );
}

// Every business sector with its dealers; choosing one lists those dealers.
export default function SectorsExplorer({ place, onPlaceChange, industry, onIndustryChange }) {
  const t = useT();
  const { district, sector, cell, village } = place;
  const { data, loading, error } = useFetch(`/industries${buildQuery({ district, sector, cell, village })}`, { enabled: !industry });

  if (industry) {
    return (
      <>
        <div className="bg-white">
          <Container className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black text-loco-navy sm:text-3xl">{t(`industries.${industry}`)}</h2>
              <Button variant="outline" size="sm" onClick={() => onIndustryChange("")}><ArrowLeft size={16} /> {t("sectors.all")}</Button>
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {INDUSTRIES.map((key) => {
                const Icon = INDUSTRY_ICONS[key];
                return (
                  <button key={key} type="button" aria-pressed={key === industry} onClick={() => onIndustryChange(key)} className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${key === industry ? "bg-loco-navy text-white" : "border border-blue-100 bg-white text-loco-ink hover:bg-loco-ice"}`}>
                    <Icon size={16} className={key === industry ? "text-loco-sky" : "text-loco-blue"} /> {t(`industries.${key}`)}
                  </button>
                );
              })}
            </div>
          </Container>
        </div>
        <DealersFeed place={place} onPlaceChange={onPlaceChange} industry={industry} />
      </>
    );
  }

  const ranked = [...(data?.industries || [])].sort((a, b) => b.dealers - a.dealers);

  return (
    <Container className="py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-loco-navy sm:text-3xl">{district ? t("sectors.titleIn", { place: locationLabel(place) }) : t("sectors.title")}</h2>
          <p className="mt-1 text-sm text-gray-600">{t("sectors.text")}</p>
        </div>
        {district && <Button variant="outline" size="sm" onClick={() => onPlaceChange({ ...EMPTY_LOCATION })}>{t("sectors.allRwanda")} <ArrowRight size={16} /></Button>}
      </div>

      {error ? (
        <Message>{error}</Message>
      ) : !data ? (
        <Spinner label={t("common.loading")} />
      ) : (
        <div className={`grid grid-cols-2 gap-3 transition sm:gap-4 lg:grid-cols-4 ${loading ? "opacity-60" : ""}`}>
          {ranked.map((entry, index) => <SectorTile key={entry.key} industry={entry} wide={index < 2} delay={index * 35} onOpen={onIndustryChange} />)}
        </div>
      )}
      {data?.unsorted > 0 && <p className="mt-4 text-sm text-gray-600">{t("sectors.unsorted", { count: data.unsorted })}</p>}
    </Container>
  );
}
