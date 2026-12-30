import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Hero from "../components/Hero";
import DealersFeed from "../components/home/DealersFeed";
import HomeTabs, { HOME_TABS } from "../components/home/HomeTabs";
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
import UseMyLocation from "../components/UseMyLocation";
import { detectByNetwork, nearFor } from "../lib/geo";
import { buildQuery } from "../api/api";
import { INDUSTRIES } from "../lib/industries";
import { getSavedLocation, locationLabel, saveLocation } from "../lib/locations";

const TAB_KEY = "loco.homeTab";

function savedTab() {
  try {
    const saved = localStorage.getItem(TAB_KEY);
    if (HOME_TABS.includes(saved)) return saved;
  } catch {
    // Storage unavailable.
  }
  return "people";
}

export default function HomePage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const [ownTab, setTab] = useState(savedTab);
  const tab = HOME_TABS.includes(params.get("tab")) ? params.get("tab") : ownTab;

  useEffect(() => {
    try {
      localStorage.setItem(TAB_KEY, tab);
    } catch {
      // Storage unavailable.
    }
  }, [tab]);

  function changeTab(next) {
    setTab(next);
    const search = new URLSearchParams(params);
    search.delete("industry");
    if (next === "people") search.delete("tab"); else search.set("tab", next);
    setParams(search, { replace: true });
  }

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
        <Container className="flex flex-col gap-3 pb-4 pt-5 lg:flex-row lg:items-center lg:justify-between">
          <HomeTabs active={tab} onChange={changeTab} />
          <UseMyLocation place={place} onChange={changePlace} />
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
