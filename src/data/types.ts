export const VIBES = [
  "beach",
  "mountain",
  "city",
  "culture",
  "food",
  "adventure",
  "wellness",
  "nightlife",
  "nature",
  "wildlife",
  "remote",
  "romance",
] as const;
export type Vibe = (typeof VIBES)[number];

export const VIBE_FR: Record<Vibe, string> = {
  beach: "Plages et îles",
  mountain: "Montagnes et lacs",
  city: "Villes",
  culture: "Culture et histoire",
  food: "Gastronomie et vin",
  adventure: "Aventure",
  wellness: "Bien-être et spa",
  nightlife: "Vie nocturne",
  nature: "Nature",
  wildlife: "Faune et safari",
  remote: "Bout du monde",
  romance: "Romantique",
};

export const REGION_FR: Record<string, string> = {
  Mediterranean: "Méditerranée",
  "Western Europe": "Europe de l'Ouest",
  Alps: "Alpes",
  "Atlantic islands": "Îles de l'Atlantique",
  Nordics: "Pays nordiques",
  "Indian Ocean": "Océan Indien et Inde",
  "Southeast Asia": "Asie du Sud-Est",
  "East Asia": "Asie de l'Est",
  "Africa & Middle East": "Afrique et Moyen-Orient",
  Americas: "Amériques",
  Pacific: "Pacifique",
};

export const VIBE_LABELS: Record<Vibe, string> = {
  beach: "Beach & islands",
  mountain: "Mountains & lakes",
  city: "Cities",
  culture: "Culture & history",
  food: "Food & wine",
  adventure: "Adventure",
  wellness: "Wellness & spa",
  nightlife: "Nightlife",
  nature: "Nature",
  wildlife: "Wildlife & safari",
  remote: "Off-grid & remote",
  romance: "Pure romance",
};

export const REGIONS = [
  "Mediterranean",
  "Western Europe",
  "Alps",
  "Atlantic islands",
  "Nordics",
  "Indian Ocean",
  "Southeast Asia",
  "East Asia",
  "Africa & Middle East",
  "Americas",
  "Pacific",
] as const;
export type Region = (typeof REGIONS)[number];

export type Level = "budget" | "mid" | "luxury";

export interface Destination {
  id: string;
  name: string;
  country: string;
  /** ISO 3166-1 alpha-2, used for live visa and country data */
  countryCode: string;
  region: Region;
  europe: boolean;
  lat: number;
  lon: number;
  tagline: string;
  description?: string;
  vibes: Partial<Record<Vibe, number>>; // 0 to 5
  /** months (1-12) that are ideal */
  bestMonths: number[];
  /** months that are fine but not ideal; the rest are "avoid" */
  okMonths: number[];
  /** typical door-to-door flight hours from Paris */
  flightHours: number;
  direct: boolean;
  /** hours ahead of (+) or behind (-) Paris in July */
  timeDiff: number;
  /** typical spend per day for the couple, excluding flights, in EUR */
  dailyCost: Record<Level, number>;
  /** typical economy return fare per person from Paris, in EUR */
  flightCost: [number, number];
  idealNights: [number, number];
  currency: string;
  highlights?: string[];
  activities?: string[];
  stayTypes?: string[];
  foods?: string[];
  shopping?: string[];
  romance?: string;
  events?: { month: number; name: string }[];
  /** Wikivoyage pages used for live see, do, eat, drink, buy and sleep listings */
  guidePages: string[];
  /** Wikipedia page used for the live photo and summary */
  wiki: string;
  /** where to look for photos when the map point (often the airport city) is not the view */
  photoAt?: [number, number];
  tier?: "flagship" | "explore";
  fr?: { tagline?: string; description?: string };
  /** honest warnings */
  watchOut?: string[];
  /** main arrival airport (IATA) when known */
  airport?: string;
  /** set when the couple built this trip themselves (stops + nights) */
  trip?: { stops: import("@/lib/trips").TripStop[]; months: number[]; nights: number; nameFr?: string; airport: string | null; homeAirport: string | null };
  /** Commons file for the hero photo of a built trip */
  heroFile?: string | null;
  /** live climate of a built trip's first stop (Open-Meteo) */
  climateLive?: { hi: number[]; lo: number[]; rain: number[]; hum: number[]; cloud: number[] };
}
