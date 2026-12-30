// Pages left open during an update keep running the old code, which may ask
// the API or the file server for things that no longer exist.
const ENTRY = /assets\/index-[\w-]+\.js/;
const RELOADED_AT = "loco.reloadedAt";

// At most one automatic reload a minute, so a broken update cannot loop.
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) || 0) < 60_000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

// Only the landing page reloads by itself: other pages may hold a half-filled form.
const canReload = () =>
  document.visibilityState === "visible" &&
  window.location.pathname === "/" &&
  !document.activeElement?.matches("input, textarea, select");

async function reloadIfOutdated() {
  if (!canReload()) return;
  try {
    const running = document.querySelector('script[type="module"][src]')?.src.match(ENTRY)?.[0];
    const response = await fetch("/", { cache: "no-store" });
    const latest = response.ok ? (await response.text()).match(ENTRY)?.[0] : null;
    if (running && latest && running !== latest && canReload()) reloadOnce();
  } catch {
    // Offline: try again later.
  }
}

export function keepUpToDate() {
  if (!import.meta.env.PROD) return;
  document.addEventListener("visibilitychange", reloadIfOutdated);
  setInterval(reloadIfOutdated, 5 * 60_000);
  // A page file of the old version is gone: load the new version instead.
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnce()) event.preventDefault();
  });
}
