import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Hero from "../components/Hero";
import DealersFeed from "../components/home/DealersFeed";
import PeopleFeed from "../components/home/PeopleFeed";
import SectorsExplorer from "../components/home/SectorsExplorer";
import {
  CategoryStrip,
  HowItWorks,
  JobStrip,
  ListingStrip,
  PillarStrip,
  SellerCTA,
  TrustStrip,
} from "../components/Sections";
import { Container } from "../components/ui";
import { useT } from "../i18n";
import { detectByNetwork, nearFor } from "../lib/geo";
import { buildQuery } from "../api/api";
import { INDUSTRIES } from "../lib/industries";
import { homeTab, saveHomeTab } from "../lib/tabs";
import { getSavedLocation, locationLabel, saveLocation } from "../lib/locations";

export default function HomePage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const tab = homeTab(params);
  useEffect(() => saveHomeTab(tab), [tab]);

  // The open business sector is part of the address, so "back" closes it.
  const industry = INDUSTRIES.includes(params.get("industry")) ? params.get("industry") : "";
  function changeIndustry(next) {
    setParams(next ? { tab: "sectors", industry: next } : { tab: "sectors" });
  }

  const [place, setPlace] = useState(getSavedLocation);
  const district = place.district;
  const near = nearFor(place);
  const placeQuery = buildQuery({ ...place, ...(near ? { near, sort: "nearest" } : {}) }).replace(/^\?/, "&");

  // First visit on this device: open on the district the network suggests.
  useEffect(() => {
    if (place.district) return;
    let cancelled = false;
    detectByNetwork().then((found) => { if (found && !cancelled) setPlace(found); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changePlace(next) {
    saveLocation(next);
    setPlace(next);
  }

  return (
    <main className="bg-loco-ice">
      <div className="bg-white">
        <Container className="pb-4 pt-5">
          <h1 className="text-xl font-black leading-tight text-loco-navy sm:text-2xl">{t("landing.headline")}</h1>
          {tab === "dealers" && <p className="mt-2 text-sm text-gray-600 sm:text-base"><strong className="text-loco-navy">{t("dealers.connectWith")}</strong> {t("dealers.connectKinds")}</p>}
        </Container>
      </div>

      {tab === "people" && <PeopleFeed place={place} onPlaceChange={changePlace} />}
      {tab === "dealers" && <DealersFeed place={place} onPlaceChange={changePlace} />}
      {tab === "sectors" && <SectorsExplorer place={place} onPlaceChange={changePlace} industry={industry} onIndustryChange={changeIndustry} />}
      {tab === "market" && (
        <>
          <div className="bg-white"><Container className="pb-5"><Hero place={place} onPlaceChange={changePlace} /></Container></div>
          <PillarStrip />
          <CategoryStrip kind="GOODS" basePath="/shop" eyebrow={t("home.browseLocally")} title={t("landing.marketTitle")} />
          <ListingStrip
            query={`?condition=NEW&type=PRODUCT&perPage=8${placeQuery}`}
            eyebrow={district ? t("home.freshIn", { district: locationLabel(place) }) : t("home.freshNearby")}
            title={t("home.everydayGoods")}
            to="/shop"
            emptyText={t("home.noProducts")}
          />
          <ListingStrip
            query={`?condition=USED&perPage=8${placeQuery}`}
            eyebrow={t("home.saveMoney")}
            title={t("home.secondHandDeals")}
            to="/second-hand"
            emptyText={t("home.noSecondHand")}
          />
          <JobStrip place={place} near={near} />
          <CategoryStrip kind="SERVICES" basePath="/services" eyebrow={t("home.skilledNearby")} title={t("home.localServices")} />
        </>
      )}

      <TrustStrip />
      <HowItWorks />
      <SellerCTA />
    </main>
  );
}
