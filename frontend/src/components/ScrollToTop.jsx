import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Scrolls to the top on every route or tab change, like a classic multi-page site.
export default function ScrollToTop() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const view = `${pathname}|${params.get("tab")}|${params.get("industry")}`;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [view]);

  return null;
}
