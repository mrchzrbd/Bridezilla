import type { Vibe } from "@/data/types";

export interface Side {
  emoji: string;
  en: string;
  fr: string;
  /** vibes this answer leans toward, fed into the "for you" ranking */
  vibes?: Vibe[];
}
export interface Dilemma {
  id: string;
  a: Side;
  b: Side;
}

/** Honeymoon dilemmas. Ids are stable: answers are saved by id. */
export const DILEMMAS: Dilemma[] = [
  { id: "beach-hike", a: { emoji: "🏖️", en: "Lazy beach days", fr: "Journées farniente à la plage", vibes: ["beach", "wellness"] }, b: { emoji: "🥾", en: "Hikes with a view", fr: "Randos avec vue", vibes: ["adventure", "mountain"] } },
  { id: "trattoria-michelin", a: { emoji: "🍝", en: "A tiny trattoria, no menu", fr: "Une petite trattoria, sans carte", vibes: ["food", "culture"] }, b: { emoji: "🍾", en: "A Michelin tasting menu", fr: "Un menu dégustation étoilé", vibes: ["food", "romance"] } },
  { id: "city-remote", a: { emoji: "🌃", en: "City lights", fr: "Les lumières de la ville", vibes: ["city", "nightlife"] }, b: { emoji: "🌌", en: "Nobody around for miles", fr: "Personne à des kilomètres", vibes: ["remote", "nature"] } },
  { id: "villa-palace", a: { emoji: "🛖", en: "Overwater villa", fr: "Villa sur pilotis", vibes: ["beach", "romance"] }, b: { emoji: "🏰", en: "Old palace hotel", fr: "Hôtel dans un vieux palais", vibes: ["culture", "city"] } },
  { id: "turtles-safari", a: { emoji: "🐢", en: "Snorkel with turtles", fr: "Snorkeling avec les tortues", vibes: ["beach", "wildlife"] }, b: { emoji: "🦁", en: "Safari at dawn", fr: "Safari à l'aube", vibes: ["wildlife", "adventure"] } },
  { id: "hot-mild", a: { emoji: "☀️", en: "35° and blazing sun", fr: "35° et grand soleil", vibes: ["beach"] }, b: { emoji: "🍃", en: "24° and a breeze", fr: "24° et une brise", vibes: ["mountain", "nature"] } },
  { id: "planned-free", a: { emoji: "📋", en: "Every day planned", fr: "Chaque jour planifié" }, b: { emoji: "🎲", en: "Wake up and see", fr: "On verra au réveil" } },
  { id: "roadtrip-oneplace", a: { emoji: "🚗", en: "Road trip, four stops", fr: "Road trip, quatre étapes", vibes: ["adventure"] }, b: { emoji: "🧳", en: "One place, unpack once", fr: "Un seul endroit, on défait la valise une fois", vibes: ["wellness"] } },
  { id: "spa-surf", a: { emoji: "💆", en: "Couples spa day", fr: "Journée spa en duo", vibes: ["wellness", "romance"] }, b: { emoji: "🏄", en: "Surf lesson", fr: "Cours de surf", vibes: ["adventure", "beach"] } },
  { id: "rooftop-bonfire", a: { emoji: "🍸", en: "Rooftop cocktails", fr: "Cocktails sur un rooftop", vibes: ["nightlife", "city"] }, b: { emoji: "🔥", en: "Bonfire under the stars", fr: "Feu de camp sous les étoiles", vibes: ["nature", "remote"] } },
  { id: "ruins-markets", a: { emoji: "🏛️", en: "Temples and ruins", fr: "Temples et ruines", vibes: ["culture"] }, b: { emoji: "🧺", en: "Markets and little shops", fr: "Marchés et petites boutiques", vibes: ["city", "food"] } },
  { id: "short-far", a: { emoji: "✈️", en: "Two hours on a plane", fr: "Deux heures d'avion" }, b: { emoji: "🌏", en: "Twelve hours, other side of the world", fr: "Douze heures, à l'autre bout du monde", vibes: ["remote"] } },
  { id: "sunrise-sunset", a: { emoji: "🌅", en: "Sunrise people", fr: "Team lever de soleil", vibes: ["nature"] }, b: { emoji: "🌇", en: "Sunset people", fr: "Team coucher de soleil", vibes: ["romance"] } },
  { id: "photos-offline", a: { emoji: "📸", en: "Photos of everything", fr: "Des photos de tout" }, b: { emoji: "📵", en: "Phones in the drawer", fr: "Téléphones au tiroir", vibes: ["remote", "wellness"] } },
  { id: "streetfood-candle", a: { emoji: "🍜", en: "Street food crawl", fr: "Tournée street food", vibes: ["food", "city"] }, b: { emoji: "🕯️", en: "Candlelit dinner on the sand", fr: "Dîner aux chandelles sur le sable", vibes: ["romance", "beach"] } },
  { id: "peaks-palms", a: { emoji: "🏔️", en: "Snowy peaks", fr: "Sommets enneigés", vibes: ["mountain"] }, b: { emoji: "🌴", en: "Palm trees", fr: "Palmiers", vibes: ["beach"] } },
  { id: "kayak-yacht", a: { emoji: "🛶", en: "Kayak to a hidden cove", fr: "Kayak vers une crique cachée", vibes: ["adventure", "nature"] }, b: { emoji: "🛥️", en: "Private boat with a chef", fr: "Bateau privé avec un chef", vibes: ["romance", "food"] } },
  { id: "hotel-experiences", a: { emoji: "🛏️", en: "Splurge on the hotel", fr: "On craque pour l'hôtel", vibes: ["wellness", "romance"] }, b: { emoji: "🎟️", en: "Splurge on experiences", fr: "On craque pour les expériences", vibes: ["adventure", "culture"] } },
  { id: "elephants-wine", a: { emoji: "🐘", en: "Wild animals", fr: "Animaux sauvages", vibes: ["wildlife"] }, b: { emoji: "🍷", en: "Wine country", fr: "Route des vins", vibes: ["food"] } },
  { id: "dance-early", a: { emoji: "💃", en: "Dance till 3am", fr: "Danser jusqu'à 3 h", vibes: ["nightlife"] }, b: { emoji: "😴", en: "In bed by 10, up for the light", fr: "Au lit à 22 h, debout pour la lumière", vibes: ["nature", "wellness"] } },
];
