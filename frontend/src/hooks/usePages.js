import { useEffect, useState } from "react";
import { buildQuery } from "../api/api";
import useFetch from "./useFetch";

// A list that grows with "show more". `field` is the array in the response;
// changing any filter starts again from the first page.
export default function usePages(path, field, filters, perPage, { enabled = true } = {}) {
  const key = buildQuery({ ...filters, perPage });
  const [asked, setAsked] = useState({ key, page: 1 });
  const page = asked.key === key ? asked.page : 1;
  const { data, loading, error } = useFetch(`${path}${buildQuery({ ...filters, perPage, page })}`, { enabled });
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!data?.[field]) return;
    setItems((current) => {
      if (data.pagination.page === 1) return data[field];
      const seen = new Set(current.map((item) => item.id));
      return [...current, ...data[field].filter((item) => !seen.has(item.id))];
    });
  }, [data, field]);

  return {
    items,
    loading,
    error,
    ready: Boolean(data || error),
    total: data?.pagination?.total ?? 0,
    hasMore: page < (data?.pagination?.totalPages ?? 1),
    showMore: () => setAsked({ key, page: page + 1 }),
  };
}
