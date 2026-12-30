import { BadgeCheck, MapPin, Phone, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { useT } from "../i18n";
import { recordConnection } from "../lib/connect";
import { DEALER_TYPE_ICONS, DEALER_TYPES } from "../lib/dealerTypes";
import { INDUSTRY_ICONS } from "../lib/industries";
import { placeLabel } from "../lib/locations";
import { whatsappLink } from "../lib/rwanda";
import DemoBadge from "./DemoBadge";
import WhatsAppIcon from "./WhatsAppIcon";

// A business card: cover photo, overlapping logo, and the ways to reach them.
export default function DealerCard({ shop }) {
  const t = useT();
  const whatsapp = whatsappLink(shop.whatsapp || shop.phone, t("dealers.prefill", { shop: shop.name }));
  const reach = (channel) => recordConnection({ personId: shop.owner?.id, channel });
  const SectorIcon = INDUSTRY_ICONS[shop.industry];
  const action = "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold";

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <Link to={`/shops/${shop.slug}`} tabIndex={-1} aria-hidden="true" className="relative block h-32 overflow-hidden bg-linear-to-br from-loco-navy to-loco-blue">
        {shop.coverUrl && <img src={shop.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
        <DemoBadge show={shop.owner?.demo} className="absolute left-3 top-3" />
        {shop.distanceKm != null && <span className="absolute right-3 top-3 rounded-full bg-loco-navy/90 px-2.5 py-1 text-[11px] font-bold text-white">{t("geo.kmAway", { km: shop.distanceKm })}</span>}
      </Link>

      <div className="flex flex-1 flex-col p-4 pt-0">
        <span className="relative -mt-8 grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border-4 border-white bg-loco-ice text-2xl font-black text-loco-navy shadow">
          {shop.logoUrl ? <img src={shop.logoUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : shop.name.charAt(0)}
        </span>
        <h3 className="mt-2 text-lg font-black leading-tight text-loco-ink">
          <Link to={`/shops/${shop.slug}`} className="hover:text-loco-blue">{shop.name}</Link>
          {shop.verified && <BadgeCheck size={17} aria-label={t("common.verified")} className="ml-1 inline text-loco-sky-dark" />}
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-gray-500"><MapPin size={13} className="shrink-0 text-loco-blue" /><span className="truncate">{placeLabel(shop)}</span></p>
        {SectorIcon && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-gray-500"><SectorIcon size={13} className="shrink-0 text-loco-blue" /><span className="truncate">{t(`industries.${shop.industry}`)}</span></p>}
        {shop.dealerTypes?.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {DEALER_TYPES.filter((key) => shop.dealerTypes.includes(key)).map((key) => {
              const Icon = DEALER_TYPE_ICONS[key];
              return <li key={key} className="inline-flex items-center gap-1 rounded-full bg-loco-ice px-2.5 py-1 text-[11px] font-bold text-loco-navy"><Icon size={12} className="text-loco-blue" /> {t(`dealerTypes.${key}`)}</li>;
            })}
          </ul>
        )}
        {shop.description && <p className="mt-2 line-clamp-2 text-sm text-gray-600">{shop.description}</p>}

        <div className="mt-auto flex gap-2 pt-4">
          {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" onClick={() => reach("WHATSAPP")} className={`${action} flex-1 bg-[#25D366] text-white hover:bg-[#1ebe5d]`}><WhatsAppIcon size={16} /> WhatsApp</a>}
          {shop.phone && <a href={`tel:${shop.phone}`} onClick={() => reach("CALL")} aria-label={t("dealers.call", { shop: shop.name })} className={`${action} border border-blue-100 text-loco-navy hover:bg-loco-ice`}><Phone size={16} /></a>}
          <Link to={`/shops/${shop.slug}`} className={`${action} ${whatsapp ? "" : "flex-1"} bg-loco-ice text-loco-navy hover:bg-loco-navy hover:text-white`}><Store size={16} /> {t("dealers.visit")}</Link>
        </div>
      </div>
    </article>
  );
}
