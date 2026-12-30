import { BsShieldLockFill } from "react-icons/bs";
import { FaBolt, FaBookOpen, FaBroom, FaCartShopping, FaClapperboard, FaCoins, FaHandshake, FaHeartPulse, FaHelmetSafety, FaLandmark, FaLaptopCode, FaRecycle, FaSeedling, FaSuitcase, FaTruckFast } from "react-icons/fa6";
import { GiSoccerKick, GiStoneCrafting } from "react-icons/gi";
import { IoCarSport } from "react-icons/io5";
import { MdFactory } from "react-icons/md";
import { PiCoatHangerFill } from "react-icons/pi";

// Business sectors, with the same keys as backend/src/constants/industries.js.
// Names are in the dictionaries under "industries".
export const INDUSTRY_ICONS = {
  agriculture: FaSeedling,
  manufacturing: MdFactory,
  construction: FaHelmetSafety,
  trade: FaCartShopping,
  transport: FaTruckFast,
  ict: FaLaptopCode,
  finance: FaCoins,
  education: FaBookOpen,
  health: FaHeartPulse,
  tourism: FaSuitcase,
  energy: FaBolt,
  professional: FaHandshake,
  personal: FaBroom,
  automotive: IoCarSport,
  media: FaClapperboard,
  fashion: PiCoatHangerFill,
  mining: GiStoneCrafting,
  environment: FaRecycle,
  security: BsShieldLockFill,
  government: FaLandmark,
  sports: GiSoccerKick,
};
export const INDUSTRIES = Object.keys(INDUSTRY_ICONS);

// Everyday words, in the three languages, that point to dealers. `find` picks
// the right ones inside a broad sector by a word of their name or description.
const HINTS = [
  { key: "trade", find: "supermarket", words: "grocery groceries supermarket sugar rice flour salt oil soap drinks juice soda beans food epicerie supermarche sucre riz farine sel huile savon boisson haricots isukari umuceri ifu umunyu amavuta isabune ibishyimbo ibiribwa" },
  { key: "trade", find: "bakery", words: "bakery bread cake pastry boulangerie pain gateau umugati imigati" },
  { key: "trade", find: "butchery", words: "meat butcher butchery viande boucherie inyama" },
  { key: "trade", find: "furniture", words: "furniture sofa chair table bed fridge cooker meubles canape chaise lit frigo intebe ameza uburiri" },
  { key: "trade", find: "mattress", words: "mattress matelas matela" },
  { key: "trade", find: "kitchenware", words: "kitchen glassware cuisine igikoni" },
  { key: "trade", find: "baby", words: "baby kids children toys diapers bebe enfants jouets couches umwana abana" },
  { key: "agriculture", words: "farming seeds fertilizer animals chicken cow agriculture milk dairy cheese yoghurt coffee semences engrais poules vache lait fromage cafe ubuhinzi imbuto ifumbire inkoko inka amata ikawa" },
  { key: "manufacturing", words: "factory manufacturing machines usine fabrication uruganda inganda" },
  { key: "construction", words: "hardware cement paint tools pipes iron construction building house land quincaillerie ciment peinture outils tuyaux chantier maison terrain sima irangi ubwubatsi inzu ikibanza" },
  { key: "transport", words: "transport delivery truck taxi moto cargo logistics livraison camion ubwikorezi ikamyo" },
  { key: "ict", words: "phone smartphone charger laptop computer television earphones battery electronics airtime internet software telephone chargeur ordinateur televiseur ecouteurs batterie electronique telefoni mudasobwa televiziyo" },
  { key: "finance", words: "bank loan insurance money savings banque credit assurance argent banki inguzanyo ubwishingizi amafaranga" },
  { key: "education", words: "school training tutor lessons books stationery ecole formation cours livres papeterie ishuri amasomo ibitabo amahugurwa" },
  { key: "health", words: "pharmacy medicine doctor clinic hospital dentist pharmacie medicament medecin clinique hopital umuti imiti muganga ibitaro" },
  { key: "tourism", words: "hotel restaurant tour travel lodge bar guesthouse voyage hoteli resitora ubukerarugendo" },
  { key: "energy", words: "solar electricity water pump gas solaire electricite pompe eau amashanyarazi amazi" },
  { key: "professional", words: "lawyer accountant consultant notary translator avocat comptable notaire umunyamategeko" },
  { key: "personal", words: "salon spa hair barber nails cleaning laundry plumber electrician coiffure cheveux ongles nettoyage plombier electricien umusatsi inzara isuku" },
  { key: "automotive", words: "mechanic garage motorbike bicycle tyres spare mecanicien velo pneus umukanishi imodoka igare ipikipiki" },
  { key: "media", words: "photography video music printing events design photographe musique impression amafoto umuziki" },
  { key: "fashion", words: "fashion clothes clothing shoes dress shirt trousers suit jeans tailor jewellery jewelry ring watch bag beauty cosmetics makeup perfume mode vetements chaussures robe chemise pantalon costume couturier bijoux bague montre beaute cosmetiques parfum imyenda inkweto ishati ipantalo ikanzu umudozi impeta isaha ubwiza" },
  { key: "mining", words: "mining minerals stone sand mines minerais pierre sable amabuye umucanga" },
  { key: "environment", words: "recycling waste garbage recyclage dechets imyanda" },
  { key: "security", words: "security guard alarm cameras securite gardien umutekano umuzamu" },
  { key: "government", words: "government public permit administration gouvernement leta" },
  { key: "sports", words: "sport sports football ball gym jersey ballon maillot siporo umupira" },
];
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const wordsOf = (text) => plain(text).split(/[^a-z0-9]+/).filter((word) => word.length > 2);

// Same word, allowing for endings ("chargers") and half-typed words ("superm").
const alike = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

// Up to two { key, find } a search is probably about, best first. `nameOf`
// gives a sector's name in the visitor's language.
export function industriesFor(query, nameOf) {
  const asked = wordsOf(query);
  const seen = new Set();
  return [...HINTS, ...INDUSTRIES.map((key) => ({ key, words: nameOf(key) }))]
    .map(({ key, find = "", words }) => {
      const known = wordsOf(words);
      return { key, find, hits: asked.filter((word) => known.some((other) => alike(word, other))).length };
    })
    .filter(({ hits }) => hits)
    .sort((a, b) => b.hits - a.hits)
    .filter(({ key }) => !seen.has(key) && seen.add(key))
    .slice(0, 2);
}
