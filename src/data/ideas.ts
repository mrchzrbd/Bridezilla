import type { Destination, Vibe } from "./types";

/**
 * Honeymoon ideas by vibe, used when a destination has no hand-written activities.
 * Each one is a search phrase that works on GetYourGuide, Tripadvisor and TikTok,
 * so the links still land on real, bookable things in that place.
 */
export const VIBE_IDEAS: Record<Vibe, { en: string; fr: string; food?: boolean }[]> = {
  beach: [
    { en: "Snorkelling trip", fr: "Sortie snorkeling" },
    { en: "Private boat day", fr: "Journée en bateau privé" },
    { en: "Sunset sail", fr: "Voile au coucher du soleil" },
  ],
  mountain: [
    { en: "Panoramic hike", fr: "Randonnée panoramique" },
    { en: "Cable car to the summit", fr: "Téléphérique jusqu'au sommet" },
    { en: "Lake picnic", fr: "Pique-nique au bord du lac" },
  ],
  city: [
    { en: "Food walking tour", fr: "Visite gourmande à pied" },
    { en: "Rooftop bar at sunset", fr: "Bar en rooftop au coucher du soleil" },
    { en: "Old town walking tour", fr: "Visite de la vieille ville" },
  ],
  culture: [
    { en: "Guided tour of the old town", fr: "Visite guidée du centre historique" },
    { en: "Museum skip-the-line", fr: "Musée coupe-file" },
    { en: "Local craft workshop", fr: "Atelier d'artisanat local" },
  ],
  food: [
    { en: "Cooking class for two", fr: "Cours de cuisine à deux", food: true },
    { en: "Wine tasting", fr: "Dégustation de vin", food: true },
    { en: "Market tour", fr: "Visite du marché", food: true },
  ],
  adventure: [
    { en: "Off-road day trip", fr: "Excursion en 4x4" },
    { en: "Scenic flight", fr: "Survol en avion ou hélicoptère" },
    { en: "Kayak tour", fr: "Sortie en kayak" },
  ],
  wellness: [
    { en: "Couples massage", fr: "Massage en duo" },
    { en: "Hot springs", fr: "Sources chaudes" },
    { en: "Sunrise yoga", fr: "Yoga au lever du soleil" },
  ],
  nightlife: [
    { en: "Cocktail bar crawl", fr: "Tournée des bars à cocktails" },
    { en: "Live music night", fr: "Soirée concert" },
  ],
  nature: [
    { en: "National park day trip", fr: "Excursion dans le parc national" },
    { en: "Sunrise viewpoint", fr: "Point de vue au lever du soleil" },
    { en: "Guided nature walk", fr: "Balade nature guidée" },
  ],
  wildlife: [
    { en: "Game drive", fr: "Safari en 4x4" },
    { en: "Hot air balloon safari", fr: "Safari en montgolfière" },
    { en: "Bush walk with a ranger", fr: "Marche dans la brousse avec un ranger" },
  ],
  remote: [
    { en: "Stargazing", fr: "Observation des étoiles" },
    { en: "Remote lodge stay", fr: "Nuit dans un lodge isolé" },
  ],
  romance: [
    { en: "Private dinner on the beach", fr: "Dîner privé sur la plage" },
    { en: "Couple photo shoot", fr: "Séance photo en couple" },
    { en: "Sunset cruise", fr: "Croisière au coucher du soleil" },
  ],
};

/** Up to `n` ideas from the destination's strongest vibes, strongest first. */
export function ideasFor(d: Destination, lang: "en" | "fr", n = 8): { title: string; food: boolean }[] {
  const vibes = (Object.entries(d.vibes) as [Vibe, number][]).filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]);
  const out: { title: string; food: boolean }[] = [];
  for (let round = 0; round < 3 && out.length < n; round++)
    for (const [v] of vibes) {
      const idea = VIBE_IDEAS[v][round];
      if (idea && out.length < n && !out.some((o) => o.title === idea[lang])) out.push({ title: idea[lang], food: !!idea.food });
    }
  return out;
}

