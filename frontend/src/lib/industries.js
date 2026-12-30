import { Baby, Car, Dumbbell, GraduationCap, Hammer, Handshake, Package, Shirt, ShoppingBasket, Smartphone, Sofa, Sparkles, Sprout, UtensilsCrossed } from "lucide-react";

// Business sectors, with the same keys as backend/src/constants/industries.js.
// Names are in the dictionaries under "industries".
export const INDUSTRY_ICONS = {
  groceries: ShoppingBasket,
  food: UtensilsCrossed,
  fashion: Shirt,
  beauty: Sparkles,
  electronics: Smartphone,
  hardware: Hammer,
  home: Sofa,
  kids: Baby,
  sports: Dumbbell,
  farming: Sprout,
  transport: Car,
  education: GraduationCap,
  services: Handshake,
  other: Package,
};
export const INDUSTRIES = Object.keys(INDUSTRY_ICONS);

// Everyday words, in the three languages, that point to a business sector.
const WORDS = {
  groceries: "grocery groceries supermarket sugar rice flour salt oil soap drinks water juice soda beans food epicerie supermarche sucre riz farine sel huile savon boisson eau haricots isukari umuceri ifu umunyu amavuta isabune amazi ibishyimbo ibiribwa",
  food: "food bakery bread cake pastry coffee cafe milk dairy cheese yoghurt meat butcher butchery restaurant boulangerie pain gateau lait fromage viande boucherie umugati imigati ikawa amata inyama amafunguro",
  fashion: "fashion clothes clothing shoes dress shirt trousers suit jeans tailor jewellery jewelry ring watch bag mode vetements chaussures robe chemise pantalon costume couturier bijoux bague montre imyenda inkweto ishati ipantalo ikanzu umudozi impeta isaha",
  beauty: "beauty cosmetics salon spa hair barber nails makeup perfume pharmacy medicine beaute cosmetiques coiffure cheveux ongles parfum pharmacie medicament ubwiza umusatsi inzara umuti imiti",
  electronics: "phone smartphone charger laptop computer television earphones battery electronics airtime telephone chargeur ordinateur televiseur ecouteurs batterie electronique telefoni mudasobwa televiziyo charger",
  hardware: "hardware cement paint nails tools pipes pump solar iron construction building quincaillerie ciment peinture outils tuyaux pompe solaire chantier sima irangi ibikoresho ubwubatsi",
  home: "furniture sofa chair table bed mattress kitchen fridge cooker glassware curtains gas meubles canape chaise lit matelas cuisine frigo rideaux intebe ameza uburiri matela igikoni",
  kids: "baby kids children toys diapers bebe enfants jouets couches umwana abana",
  sports: "sport sports football ball gym jersey ballon maillot siporo umupira",
  farming: "farming seeds fertilizer animals chicken cow agriculture semences engrais poules vache ubuhinzi imbuto ifumbire inkoko inka",
  transport: "transport mechanic garage taxi moto motorbike bicycle delivery tyres spare mecanicien velo livraison pneus umukanishi imodoka igare ipikipiki",
  education: "school training tutor lessons books stationery education ecole formation cours livres papeterie ishuri amasomo ibitabo amahugurwa",
  services: "cleaning laundry plumber electrician repair printing photography events nettoyage plombier electricien reparation impression photographe isuku amashanyarazi gusana",
};
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const wordsOf = (text) => plain(text).split(/[^a-z0-9]+/).filter((word) => word.length > 2);

// Same word, allowing for endings ("chargers") and half-typed words ("superm").
const alike = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

// Up to two business sectors a search is probably about, best first. `nameOf`
// gives a sector's name in the visitor's language.
export function industriesFor(query, nameOf) {
  const asked = wordsOf(query);
  return Object.keys(WORDS)
    .map((key) => {
      const known = [...wordsOf(WORDS[key]), ...wordsOf(nameOf(key))];
      return { key, hits: asked.filter((word) => known.some((other) => alike(word, other))).length };
    })
    .filter(({ hits }) => hits)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2)
    .map(({ key }) => key);
}
