import { Phone, Search, Store } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import usePages from "../../hooks/usePages";
import { useT } from "../../i18n";
import { DEALER_TYPE_ICONS, DEALER_TYPES } from "../../lib/dealerTypes";
import { nearFor } from "../../lib/geo";
import { EMPTY_LOCATION } from "../../lib/locations";
import DealerCard from "../DealerCard";
import PlaceField from "../PlaceField";
import { Button, Container, EmptyState, Message, Spinner } from "../ui";

const chip = (on) => `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${on ? "bg-loco-navy text-white" : "border border-blue-100 bg-white text-loco-ink hover:bg-loco-ice"}`;
const chipIcon = (on) => (on ? "text-loco-sky" : "text-loco-blue");

export default function DealersFeed({ place, onPlaceChange, industry = "" }) {
  const t = useT();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [dealerType, setDealerType] = useState("");
  const [reachable, setReachable] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);

  const { items, total, loading, error, hasMore, showMore } = usePages("/shops", "shops", { ...place, near: nearFor(place), search, industry, dealerType, contact: reachable ? "1" : "" }, 12);

  return (
    <section>
      <div className="bg-white">
        <Container className="pb-5">
          <div className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-white p-2 shadow-sm lg:flex-row lg:items-center">
            <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-loco-ice px-3">
              <Search size={20} className="shrink-0 text-loco-navy" />
              <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={t("dealers.searchPh")} aria-label={t("common.search")} className="w-full bg-transparent py-3 outline-none" />
            </label>
            <PlaceField value={place} onChange={onPlaceChange} />
          </div>
          <div role="group" aria-label={t("dealers.connectWith")} className="mt-4 flex flex-wrap items-center gap-2">
            <strong className="w-full text-sm text-loco-navy sm:mr-1 sm:w-auto">{t("dealers.connectWith")}</strong>
            {DEALER_TYPES.map((key) => {
              const Icon = DEALER_TYPE_ICONS[key];
              const on = dealerType === key;
              return <button key={key} type="button" aria-pressed={on} onClick={() => setDealerType(on ? "" : key)} className={chip(on)}><Icon size={16} className={chipIcon(on)} /> {t(`dealerTypesMany.${key}`)}</button>;
            })}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <button type="button" aria-pressed={reachable} onClick={() => setReachable((current) => !current)} className={chip(reachable)}>
              <Phone size={16} className={chipIcon(reachable)} /> {t("dealers.reachable")}
            </button>
            <span aria-live="polite" className="text-sm text-gray-500">{!loading && t("dealers.count", { count: total })}</span>
          </div>
        </Container>
      </div>

      <Container className="py-8">
        {error ? (
          <Message>{error}</Message>
        ) : loading && items.length === 0 ? (
          <Spinner label={t("common.loading")} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={dealerType ? DEALER_TYPE_ICONS[dealerType] : Store}
            title={dealerType ? t("dealers.noneType", { type: t(`dealerTypesMany.${dealerType}`) }) : t("dealers.none")}
            description={dealerType ? t("dealers.noneTypeText") : t("dealers.noneText")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {place.district && <Button variant="outline" onClick={() => onPlaceChange({ ...EMPTY_LOCATION })}>{t("common.allDistricts")}</Button>}
                {dealerType && <Button as={Link} to="/register?role=SELLER">{t("shops.open")}</Button>}
              </div>
            }
          />
        ) : (
          <div className={`grid gap-4 transition sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${loading ? "opacity-60" : ""}`}>
            {items.map((shop) => <DealerCard key={shop.id} shop={shop} />)}
          </div>
        )}
        {hasMore && <div className="mt-6 text-center"><Button variant="outline" onClick={showMore} loading={loading}>{t("dealers.showMore")}</Button></div>}
      </Container>
    </section>
  );
}
