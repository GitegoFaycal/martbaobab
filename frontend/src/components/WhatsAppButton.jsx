import { useT } from "../i18n";
import { recordConnection } from "../lib/connect";
import { whatsappLink } from "../lib/rwanda";
import WhatsAppIcon from "./WhatsAppIcon";

// "WhatsApp me", wherever a person, dealer or company appears. Without a
// number it says so instead of offering a chat that cannot open.
// `about` ({ personId } or { listingId }) counts the contact.
export default function WhatsAppButton({ phone, message, about, dark = false, size = 17, className = "rounded-xl px-3 py-2.5 text-sm" }) {
  const t = useT();
  const link = whatsappLink(phone, message);
  const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold ${className}`;

  if (!link) {
    return (
      <span className={`${base} ${dark ? "bg-white/15 text-white/80 backdrop-blur" : "bg-gray-100 text-gray-600"}`}>
        <WhatsAppIcon size={size} /> {t("listing.noWhatsapp")}
      </span>
    );
  }
  return (
    <a href={link} target="_blank" rel="noreferrer" onClick={() => about && recordConnection({ ...about, channel: "WHATSAPP" })} className={`${base} bg-[#25D366] text-white hover:bg-[#1ebe5d]`}>
      <WhatsAppIcon size={size} /> {t("listing.whatsappMe")}
    </a>
  );
}
