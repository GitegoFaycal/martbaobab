import { Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../i18n";
import { searchPath } from "../lib/locations";
import PlaceField from "./PlaceField";

// The main search bar: finds shops, products, people, jobs and business
// sectors at once. Without words it opens the dealers of the chosen place.
export default function Hero({ place, onPlaceChange, initialQuery = "" }) {
  const t = useT();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);

  function handleSearch(event) {
    event.preventDefault();
    navigate(query.trim() ? searchPath(query.trim(), place) : "/?tab=dealers");
  }

  return (
    <form role="search" onSubmit={handleSearch} className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-white p-2 shadow-lg shadow-blue-100/60 lg:flex-row lg:items-center">
      <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-loco-ice px-3">
        <Search className="shrink-0 text-loco-navy" size={20} />
        <input
          type="search"
          name="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t("hero.searchLabel")}
          placeholder={t("hero.phAll")}
          className="w-full bg-transparent py-3 outline-none"
        />
      </label>

      <PlaceField value={place} onChange={onPlaceChange} />

      <button type="submit" className="rounded-xl bg-loco-blue px-6 py-3 font-bold text-white hover:bg-loco-blue-dark">
        {t("common.search")}
      </button>
    </form>
  );
}
