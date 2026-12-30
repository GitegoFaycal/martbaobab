import { ChevronDown, Filter, MapPin, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ListingCard from "../../components/ListingCard";
import ShopsNearby from "../../components/ShopsNearby";
import {
  Button,
  Container,
  EmptyState,
  Input,
  Message,
  PageHeader,
  Pagination,
  Select,
  Spinner,
} from "../../components/ui";
import useFetch from "../../hooks/useFetch";
import { useT } from "../../i18n";
import { buildQuery } from "../../api/api";
import LocationPicker from "../../components/LocationPicker";
import { getSavedLocation, locationFromParams, locationLabel, saveLocation } from "../../lib/locations";
import { getSavedCoords, nearFor } from "../../lib/geo";

const MODES = {
  shop: { key: "shop", fixed: { condition: "NEW", type: "PRODUCT" }, categoryKind: "GOODS" },
  "second-hand": { key: "secondHand", fixed: { condition: "USED" }, categoryKind: "GOODS" },
  services: { key: "services", fixed: { type: "SERVICE" }, categoryKind: "SERVICES" },
};

export default function ListingsPage({ mode = "shop" }) {
  const t = useT();
  const config = MODES[mode];
  const [params, setParams] = useSearchParams();

  const filters = {
    search: params.get("search") || "",
    category: params.get("category") || "",
    ...(params.has("district") ? locationFromParams(params) : getSavedLocation()),
    sort: params.get("sort") || (getSavedCoords() ? "nearest" : "newest"),
    minPrice: params.get("minPrice") || "",
    maxPrice: params.get("maxPrice") || "",
    page: Number(params.get("page")) || 1,
  };

  const [searchText, setSearchText] = useState(filters.search);
  useEffect(() => setSearchText(filters.search), [filters.search]);

  const query = useMemo(
    () => buildQuery({ ...config.fixed, ...filters, ...(filters.sort === "nearest" ? { near: nearFor(filters) } : {}), perPage: 24 }),
    [config, filters.search, filters.category, filters.district, filters.sector, filters.cell, filters.village, filters.sort, filters.minPrice, filters.maxPrice, filters.page]
  );

  const { data, loading, error } = useFetch(`/listings${query}`);
  const { data: categoryData } = useFetch(`/categories?kind=${config.categoryKind}`);
  const categories = categoryData?.categories || [];

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries({ ...changes, page: changes.page ?? 1 }).forEach(([key, value]) => {
      if (value === "" || value === null || value === undefined || (key === "page" && value === 1)) next.delete(key);
      else next.set(key, String(value));
    });
    if ("district" in changes) {
      saveLocation(changes);
      if (!changes.district) {
        next.set("district", "");
        ["sector", "cell", "village"].forEach((level) => next.delete(level));
      }
    }
    setParams(next);
  }

  const activeFilterCount = [filters.category, filters.minPrice, filters.maxPrice].filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(false);

  return (
    <main className="min-h-[75vh] bg-loco-ice py-10">
      <Container>
        <PageHeader eyebrow={t(`sections.${config.key}Eyebrow`)} title={t(`sections.${config.key}Title`)} description={t(`sections.${config.key}Text`)} />

        <form onSubmit={(event) => { event.preventDefault(); update({ search: searchText.trim() }); }} className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-white p-2 shadow-sm md:flex-row md:items-center">
          <label className="flex min-w-0 items-center gap-2 rounded-xl bg-loco-ice px-3 md:flex-1">
            <Search size={18} className="shrink-0 text-loco-navy" />
            <input type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={t("sections.searchPh")} aria-label={t("common.search")} className="w-full bg-transparent py-3 outline-none" />
          </label>
          <div className="flex items-center gap-2 rounded-xl bg-loco-ice px-3 py-1 md:shrink-0">
            <MapPin size={18} className="shrink-0 text-loco-blue" />
            <LocationPicker layout="inline" value={filters} onChange={(place) => update(place)} selectClassName="border-0! bg-transparent! px-1! py-2! text-sm focus:ring-0!" />
          </div>
          <Button type="submit" variant="orange" className="md:shrink-0">{t("common.search")}</Button>
        </form>

        <button type="button" onClick={() => setFiltersOpen((current) => !current)} aria-expanded={filtersOpen} className="mt-4 inline-flex w-full items-center justify-between rounded-2xl border border-blue-100 bg-white px-4 py-3 text-sm font-black text-loco-navy shadow-sm lg:hidden">
          <span className="inline-flex items-center gap-2"><Filter size={16} /> {t("common.filters")}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
          <ChevronDown size={18} className={`transition ${filtersOpen ? "rotate-180" : ""}`} />
        </button>

        <div className="mt-4 grid gap-6 lg:mt-6 lg:grid-cols-[250px_1fr]">
          <aside className={`${filtersOpen ? "" : "hidden "}space-y-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm lg:sticky lg:top-36 xl:top-24 lg:block lg:self-start`}>
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-black text-loco-navy"><Filter size={17} /> {t("common.filters")}</h2>
              {activeFilterCount > 0 && <button type="button" onClick={() => update({ category: "", minPrice: "", maxPrice: "" })} className="text-xs font-bold text-loco-blue">{t("common.clear")} ({activeFilterCount})</button>}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-400">{t("common.category")}</h3>
              <ul className="max-h-72 space-y-1 overflow-y-auto pr-1 text-sm">
                <li><button type="button" onClick={() => update({ category: "" })} className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${!filters.category ? "bg-loco-ice text-loco-navy" : "hover:bg-loco-ice"}`}>{t("common.allCategories")}</button></li>
                {categories.map((category) => (
                  <li key={category.id}><button type="button" onClick={() => update({ category: category.slug })} className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${filters.category === category.slug ? "bg-loco-ice text-loco-navy" : "hover:bg-loco-ice"}`}>{category.name}</button></li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-400">{t("common.price")}</h3>
              <form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); update({ minPrice: form.get("minPrice"), maxPrice: form.get("maxPrice") }); }} className="flex items-center gap-2">
                <Input name="minPrice" type="number" min="0" placeholder={t("common.min")} defaultValue={filters.minPrice} className="px-3! py-2! text-sm" />
                <Input name="maxPrice" type="number" min="0" placeholder={t("common.max")} defaultValue={filters.maxPrice} className="px-3! py-2! text-sm" />
                <Button type="submit" size="sm" variant="outline">{t("common.go")}</Button>
              </form>
            </div>
          </aside>

          <section className="min-w-0">
            {mode === "shop" && <ShopsNearby place={filters} search={filters.search} />}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-600">
                {loading ? t("common.searching") : t("common.results", { count: data?.pagination?.total ?? 0 })} {filters.district ? t("common.in", { district: locationLabel(filters) }) : t("common.acrossRwanda")}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-gray-500">{t("common.sort")}</span>
                <Select value={filters.sort} onChange={(event) => update({ sort: event.target.value })} className="w-auto! py-2! text-sm">
                  {getSavedCoords() && <option value="nearest">{t("geo.nearest")}</option>}
                  <option value="newest">{t("common.newest")}</option>
                  <option value="price_asc">{t("common.priceAsc")}</option>
                  <option value="price_desc">{t("common.priceDesc")}</option>
                  <option value="popular">{t("common.popular")}</option>
                </Select>
              </label>
            </div>

            {error && <Message className="mb-4">{error}</Message>}

            {loading ? (
              <Spinner label={t("common.loading")} />
            ) : data?.listings?.length ? (
              <>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {data.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
                </div>
                <Pagination pagination={data.pagination} onPage={(page) => update({ page })} />
              </>
            ) : (
              <EmptyState
                title={t("common.nothingHere")}
                description={filters.district ? t("common.noResultsDistrict", { district: filters.district }) : t("common.tryAnother")}
                action={filters.district ? <Button variant="outline" onClick={() => update({ district: "" })}>{t("common.searchAll")}</Button> : null}
              />
            )}
          </section>
        </div>
      </Container>
    </main>
  );
}
