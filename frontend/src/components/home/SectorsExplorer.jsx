import { ArrowLeft } from "lucide-react";
import { buildQuery } from "../../api/api";
import useFetch from "../../hooks/useFetch";
import { useT } from "../../i18n";
import { INDUSTRIES, INDUSTRY_ICONS } from "../../lib/industries";
import { locationLabel } from "../../lib/locations";
import { Button, Container, Message, Spinner } from "../ui";
import PlaceField from "../PlaceField";
import DealersFeed from "./DealersFeed";

// One business sector: solid icon, name and how many dealers it has.
function SectorTile({ industry, delay, onOpen }) {
  const t = useT();
  const { key, dealers } = industry;
  const Icon = INDUSTRY_ICONS[key];

  return (
    <button type="button" onClick={() => onOpen(key)} className="group flex min-h-36 flex-col items-center gap-3 bg-white px-1.5 py-5 text-center text-loco-navy transition hover:bg-loco-ice focus-visible:relative focus-visible:z-10">
      <span style={{ animationDelay: `${delay}ms` }} className="loco-tile"><Icon aria-hidden="true" className="h-12 w-12 transition duration-300 group-hover:-translate-y-1 group-hover:text-loco-blue sm:h-14 sm:w-14" /></span>
      <strong className="text-xs font-bold leading-tight sm:text-sm">{t(`industries.${key}`)}</strong>
      {dealers > 0 && <span className="mt-auto whitespace-nowrap rounded-full bg-loco-ice px-2 py-0.5 text-[11px] font-bold text-loco-blue group-hover:bg-white">{t(dealers === 1 ? "dealers.countOne" : "dealers.count", { count: dealers })}</span>}
    </button>
  );
}

// Every business sector with its dealers; choosing one lists those dealers.
export default function SectorsExplorer({ place, onPlaceChange, industry, onIndustryChange }) {
  const t = useT();
  const { district, sector, cell, village } = place;
  const { data, loading, error } = useFetch(`/business-sectors${buildQuery({ district, sector, cell, village })}`, { enabled: !industry });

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

  return (
    <Container className="py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-loco-navy sm:text-3xl">{district ? t("sectors.titleIn", { place: locationLabel(place) }) : t("sectors.title")}</h2>
          <p className="mt-1 text-sm text-gray-600">{t("sectors.text")}</p>
        </div>
        <PlaceField value={place} onChange={onPlaceChange} className="border border-blue-100 bg-white!" />
      </div>

      {error ? (
        <Message>{error}</Message>
      ) : !data ? (
        <Spinner label={t("common.loading")} />
      ) : (
        <div className={`grid grid-cols-3 gap-px overflow-hidden rounded-3xl border border-blue-100 bg-blue-100 shadow-sm transition lg:grid-cols-7 ${loading ? "opacity-60" : ""}`}>
          {data.industries.map((entry, index) => <SectorTile key={entry.key} industry={entry} delay={index * 25} onOpen={onIndustryChange} />)}
        </div>
      )}
      {data?.unsorted > 0 && <p className="mt-4 text-sm text-gray-600">{t("sectors.unsorted", { count: data.unsorted })}</p>}
    </Container>
  );
}
