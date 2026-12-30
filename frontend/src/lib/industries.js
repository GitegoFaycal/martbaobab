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
