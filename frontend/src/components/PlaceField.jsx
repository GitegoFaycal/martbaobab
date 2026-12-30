import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { useState } from "react";
import { useT } from "../i18n";
import { detectByDevice, getLocationSource, saveCoords, setLocationSource } from "../lib/geo";
import LocationPicker from "./LocationPicker";

const REASONS = ["denied", "unsupported", "outside", "timeout", "unavailable"];

// The one place control of a search bar: pick a place from the lists, or let
// the device find it. Choosing "All districts" also forgets the GPS position.
export default function PlaceField({ value, onChange, depth, className = "" }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const source = value.district ? getLocationSource() : "";

  function pick(next) {
    setError("");
    if (!next.district) saveCoords(null);
    setLocationSource(next.district ? "manual" : "");
    onChange(next);
  }

  async function locate() {
    setBusy(true);
    setError("");
    try {
      onChange(await detectByDevice());
    } catch (reason) {
      setError(t(`geo.${REASONS.includes(reason.message) ? reason.message : "failed"}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-xl bg-loco-ice px-3 py-1 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-2">
        <MapPin size={18} className="shrink-0 text-loco-blue" />
        <LocationPicker layout="inline" depth={depth} value={value} onChange={pick} selectClassName="border-0! bg-transparent! px-1! py-2! text-sm focus:ring-0!" />
        {source === "ip" && <span className="text-xs text-gray-500">{t("geo.approx")}</span>}
        <button type="button" onClick={locate} disabled={busy} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-bold text-loco-blue hover:bg-white disabled:opacity-60">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : <LocateFixed size={16} />}
          {busy ? t("geo.locating") : source === "gps" ? t("geo.update") : t("geo.useMyLocation")}
        </button>
      </div>
      {error && <p role="alert" className="pb-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}
