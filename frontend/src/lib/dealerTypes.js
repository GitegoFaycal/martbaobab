import { Factory, HeartHandshake, ShoppingBag, Truck } from "lucide-react";

// What a dealer can be, with the same keys as backend/src/constants/dealer-types.js.
// Names are in the dictionaries: "dealerTypes" (one) and "dealerTypesMany".
export const DEALER_TYPE_ICONS = { commissionaire: HeartHandshake, supplier: Truck, retailer: ShoppingBag, industry: Factory };
export const DEALER_TYPES = Object.keys(DEALER_TYPE_ICONS);
