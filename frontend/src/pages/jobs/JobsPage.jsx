import { Briefcase, Search, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import JobCard from "../../components/JobCard";
import PlaceField from "../../components/PlaceField";
import { nearFor } from "../../lib/geo";
import { Button, Container, EmptyState, PageHeader, Pagination, Select, Spinner } from "../../components/ui";
import useFetch from "../../hooks/useFetch";
import { useT } from "../../i18n";
import { buildQuery } from "../../api/api";
import { JOB_TYPES } from "../../lib/format";
import { getSavedLocation, saveLocation } from "../../lib/locations";

export default function JobsPage() {
  const t = useT();
  const [params, setParams] = useSearchParams();

  const filters = {
    search: params.get("search") || "",
    category: params.get("category") || "",
    district: params.get("district") ?? getSavedLocation().district,
    jobType: params.get("jobType") || "",
    page: Number(params.get("page")) || 1,
  };

  const [text, setText] = useState(filters.search);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => setText(filters.search), [filters.search]);

  const { data, loading } = useFetch(`/jobs${buildQuery({ ...filters, near: nearFor(filters), perPage: 20 })}`);
  const { data: categoryData } = useFetch("/categories?kind=JOBS");
  const categories = categoryData?.categories || [];

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries({ page: 1, ...changes }).forEach(([key, value]) => {
      if (!value || (key === "page" && value === 1)) next.delete(key); else next.set(key, value);
    });
    if ("district" in changes) {
      saveLocation({ district: changes.district });
      if (!changes.district) next.set("district", "");
    }
    setParams(next);
  }

  return (
    <main className="min-h-[75vh] bg-loco-ice py-10">
      <Container>
        <PageHeader eyebrow={t("jobs.eyebrow")} title={t("jobs.title")} description={t("jobs.text")} action={<Button as={Link} to="/jobs/new" variant="orange" className="md:hidden"><Briefcase size={18} /> {t("jobs.postJob")}</Button>} />

        <form onSubmit={(event) => { event.preventDefault(); update({ search: text.trim() }); }} className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-white p-2 shadow-sm lg:flex-row lg:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-loco-ice px-3">
            <Search size={18} className="text-loco-navy" />
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("jobs.searchPh")} aria-label={t("common.search")} className="w-full bg-transparent py-3 outline-none" />
          </label>
          <PlaceField depth="district" value={{ district: filters.district }} onChange={({ district }) => update({ district })} />
          <Select aria-label={t("jobs.type")} value={filters.jobType} onChange={(e) => update({ jobType: e.target.value })} className="bg-loco-ice! border-0! lg:w-44!">
            <option value="">{t("jobs.allTypes")}</option>
            {Object.keys(JOB_TYPES).map((key) => <option key={key} value={key}>{t(`labels.jobTypes.${key}`)}</option>)}
          </Select>
          <Button type="submit" variant="orange">{t("common.search")}</Button>
        </form>

        <button type="button" onClick={() => setFiltersOpen((current) => !current)} aria-expanded={filtersOpen} className="mt-4 inline-flex w-full items-center justify-between rounded-2xl border border-blue-100 bg-white px-4 py-3 text-sm font-black text-loco-navy shadow-sm lg:hidden">
          <span>{t("jobs.typeOfWork")}{filters.category ? ` · ${categories.find((c) => c.slug === filters.category)?.name || ""}` : ""}</span>
          <ChevronDown size={18} className={`transition ${filtersOpen ? "rotate-180" : ""}`} />
        </button>

        <div className="mt-4 grid gap-6 lg:mt-6 lg:grid-cols-[240px_1fr]">
          <aside className={`${filtersOpen ? "" : "hidden "}rounded-2xl border border-blue-100 bg-white p-4 shadow-sm lg:sticky lg:top-36 xl:top-24 lg:block lg:self-start`}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-400">{t("jobs.typeOfWork")}</h2>
            <ul className="space-y-1 text-sm">
              <li><button type="button" onClick={() => update({ category: "" })} className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${!filters.category ? "bg-loco-ice text-loco-navy" : "hover:bg-loco-ice"}`}>{t("jobs.allWork")}</button></li>
              {categories.map((category) => (
                <li key={category.id}><button type="button" onClick={() => update({ category: category.slug })} className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${filters.category === category.slug ? "bg-loco-ice text-loco-navy" : "hover:bg-loco-ice"}`}>{category.name}</button></li>
              ))}
            </ul>
          </aside>

          <section>
            <p className="mb-4 text-sm text-gray-600">
              {loading ? t("common.searching") : t("jobs.openJobs", { count: data?.pagination?.total ?? 0 })} {filters.district ? t("common.in", { district: filters.district }) : t("common.acrossRwanda")}
            </p>

            {loading ? (
              <Spinner label={t("common.loading")} />
            ) : data?.jobs?.length ? (
              <>
                <div className="grid gap-4">{data.jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>
                <Pagination pagination={data.pagination} onPage={(page) => update({ page })} />
              </>
            ) : (
              <EmptyState
                icon={Briefcase}
                title={t("jobs.none")}
                description={filters.district ? t("jobs.noneDistrict", { district: filters.district }) : t("jobs.noneText")}
                action={<div className="flex flex-wrap justify-center gap-2">{filters.district && <Button variant="outline" onClick={() => update({ district: "" })}>{t("common.allDistricts")}</Button>}<Button as={Link} to="/jobs/new" variant="orange">{t("jobs.postJob")}</Button></div>}
              />
            )}
          </section>
        </div>
      </Container>
    </main>
  );
}
