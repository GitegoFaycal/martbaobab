// The main menu. Four tabs are views of the landing page; Jobs is a page.
export const HOME_TABS = ["market", "people", "dealers", "sectors"];
export const TABS = [...HOME_TABS, "jobs"];
export const tabPath = (tab) => (tab === "jobs" ? "/jobs" : `/?tab=${tab}`);

const TAB_KEY = "loco.homeTab";

// The landing page view: the one in the address, else the last one used here.
export function homeTab(params) {
  if (HOME_TABS.includes(params.get("tab"))) return params.get("tab");
  try {
    const saved = localStorage.getItem(TAB_KEY);
    if (HOME_TABS.includes(saved)) return saved;
  } catch {
    // Storage unavailable.
  }
  return "people";
}

export function saveHomeTab(tab) {
  try {
    localStorage.setItem(TAB_KEY, tab);
  } catch {
    // Storage unavailable.
  }
}

const TAB_OF_SECTION = {
  shop: "market",
  "second-hand": "market",
  services: "market",
  listings: "market",
  people: "people",
  shops: "dealers",
  jobs: "jobs",
};

// The tab a page belongs to, or null (search, profile, ...).
export function activeTab(pathname, params) {
  return pathname === "/" ? homeTab(params) : TAB_OF_SECTION[pathname.split("/")[1]] || null;
}
