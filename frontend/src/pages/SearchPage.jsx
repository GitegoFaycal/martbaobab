import { ArrowRight, SearchX } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import DealerCard from "../components/DealerCard";
import Hero from "../components/Hero";
import JobCard from "../components/JobCard";
import ListingCard from "../components/ListingCard";
import PersonCard from "../components/PersonCard";
import { Button, Container, EmptyState, Message, Spinner } from "../components/ui";
import usePages from "../hooks/usePages";
import { useT } from "../i18n";
import { nearFor } from "../lib/geo";
import { industriesFor, INDUSTRY_ICONS } from "../lib/industries";
import { EMPTY_LOCATION, getSavedLocation, locationFromParams, locationLabel, saveLocation, searchPath } from "../lib/locations";

const PER_PAGE = 8;

function Section({ title, count, list, link, children }) {
  const t = useT();
  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-black text-loco-navy">{title}{count != null && <span className="rounded-full bg-white px-2.5 py-0.5 text-sm text-loco-blue">{count}</span>}</h2>
        {link}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</div>
      {list.hasMore && <div className="mt-5 text-center"><Button variant="outline" onClick={list.showMore} loading={list.loading}>{t("search.showMore")}</Button></div>}
    </section>
  );
}

// Dealers of a business sector the words point to, minus those already shown.
function SectorSection({ industry, list, shown }) {
  const t = useT();
  const Icon = INDUSTRY_ICONS[industry];
  const items = list.items.filter((shop) => !shown.has(shop.id));
  if (!items.length) return null;
  return (
    <Section
      title={<><Icon size={20} className="text-loco-blue" /> {t(`industries.${industry}`)}</>}
      list={list}
      link={<Link to={`/?tab=sectors&industry=${industry}`} className="inline-flex items-center gap-1 text-sm font-bold text-loco-blue hover:underline">{t("search.openSector")} <ArrowRight size={15} /></Link>}
    >
      {items.map((shop) => <DealerCard key={shop.id} shop={shop} />)}
    </Section>
  );
}

// The four lists that match the words themselves.
function useMatches(query, place, enabled) {
  const near = nearFor(place);
  const filters = { ...place, near, search: query };
  const shops = usePages("/shops", "shops", filters, PER_PAGE, { enabled });
  const products = usePages("/listings", "listings", filters, PER_PAGE, { enabled });
  const people = usePages("/people", "people", filters, PER_PAGE, { enabled });
  const jobs = usePages("/jobs", "jobs", { district: place.district, near, search: query }, PER_PAGE, { enabled });
  const lists = [shops, products, people, jobs];
  return {
    shops, products, people, jobs, lists,
    ready: lists.every((list) => list.ready),
    total: lists.reduce((sum, list) => sum + list.total, 0),
  };
}

// Dealers of a business sector: in the chosen place, or anywhere when `widen`
// is set and the place has none.
function useSector(hint, place, widen) {
  const { key: industry = "", find: search = "" } = hint || {};
  const options = (enabled) => ({ enabled: Boolean(industry) && enabled });
  const here = usePages("/shops", "shops", { ...place, near: nearFor(place), industry, search }, PER_PAGE, options(true));
  const empty = widen && here.ready && here.total === 0;
  const everywhere = usePages("/shops", "shops", { near: nearFor(EMPTY_LOCATION), industry, search }, PER_PAGE, options(empty));
  const list = empty ? everywhere : here;
  return industry ? list : { ...list, ready: true };
}

function Results({ query, place, onAllRwanda }) {
  const t = useT();
  const [first, second] = industriesFor(query, (key) => t(`industries.${key}`));

  // Nothing in the chosen place: look in the whole country without being asked,
  // because the place is often only a guess.
  const here = useMatches(query, place, true);
  const widen = Boolean(place.district) && here.ready && here.total === 0;
  const everywhere = useMatches(query, EMPTY_LOCATION, widen);
  const { shops, products, people, jobs, lists, total } = widen ? everywhere : here;
  const sectorOne = useSector(first, place, widen);
  const sectorTwo = useSector(second, place, widen);

  const nearby = sectorOne.total + sectorTwo.total;
  const shown = new Set(shops.items.map((shop) => shop.id));
  const waiting = !here.ready || (widen && !everywhere.ready) || !sectorOne.ready || !sectorTwo.ready;
  const error = [...lists, sectorOne, sectorTwo].find((list) => list.error)?.error;
  const where = place.district ? locationLabel(place) : t("search.rwanda");
  const widenButton = place.district && !widen ? <Button variant="outline" size="sm" onClick={onAllRwanda}>{t("search.allRwanda")}</Button> : null;

  if (waiting) return <div className="mt-8"><Spinner label={t("common.searching")} /></div>;

  return (
    <>
      {error && <Message className="mt-6">{error}</Message>}
      {total + nearby === 0 ? (
        !error && <div className="mt-8"><EmptyState icon={SearchX} title={t("search.none", { query })} description={t("search.noneText")} /></div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div aria-live="polite">
            <h1 className="text-2xl font-black text-loco-navy">{total ? t("search.title", { query }) : t("search.none", { query })}</h1>
            <p className="mt-1 text-sm text-gray-600">{!total ? t("search.maybe") : widen ? t("search.widened", { place: where }) : where}</p>
          </div>
          {widenButton}
        </div>
      )}

      {products.total > 0 && <Section title={t("search.products")} count={products.total} list={products}>{products.items.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</Section>}
      {shops.total > 0 && <Section title={t("landing.dealers")} count={shops.total} list={shops}>{shops.items.map((shop) => <DealerCard key={shop.id} shop={shop} />)}</Section>}
      {people.total > 0 && <Section title={t("landing.people")} count={people.total} list={people}>{people.items.map((person) => <PersonCard key={person.id} person={person} />)}</Section>}
      {jobs.total > 0 && <Section title={t("nav.jobs")} count={jobs.total} list={jobs}>{jobs.items.map((job) => <JobCard key={job.id} job={job} />)}</Section>}
      {first && <SectorSection industry={first.key} list={sectorOne} shown={shown} />}
      {second && <SectorSection industry={second.key} list={sectorTwo} shown={shown} />}
    </>
  );
}

// One search over shops, products, people, jobs and business sectors.
export default function SearchPage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || "").trim().slice(0, 80);
  const place = params.has("district") ? locationFromParams(params) : getSavedLocation();

  function changePlace(next) {
    saveLocation(next);
    setParams(new URLSearchParams(searchPath(query, next).split("?")[1]));
  }

  return (
    <main className="min-h-[75vh] bg-loco-ice py-8">
      <Container>
        <Hero key={query} initialQuery={query} place={place} onPlaceChange={changePlace} />
        {query
          ? <Results key={`${query}|${locationLabel(place)}`} query={query} place={place} onAllRwanda={() => changePlace({ ...EMPTY_LOCATION })} />
          : <p className="mt-8 text-center text-gray-600">{t("search.start")}</p>}
      </Container>
    </main>
  );
}
