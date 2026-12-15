import type { Destination } from "@/data/types";

const q = encodeURIComponent;

/** Where to book or check one experience. Search pages only: we never claim a price or a rating. */
export function experienceLinks(what: string, d: Destination) {
  const place = d.name.split(/ & | and /)[0];
  const full = `${what} ${place}`;
  return {
    getyourguide: `https://www.getyourguide.com/s/?q=${q(full)}`,
    viator: `https://www.viator.com/searchResults/all?text=${q(full)}`,
    tripadvisor: `https://www.tripadvisor.com/Search?q=${q(full)}`,
    maps: `https://www.google.com/maps/search/?api=1&query=${q(full)}`,
    tiktok: `https://www.tiktok.com/search?q=${q(full)}`,
    youtube: `https://www.youtube.com/results?search_query=${q(full)}`,
  };
}

export interface Voice {
  id: string;
  name: string;
  kind: "reviews" | "video" | "photos" | "forum" | "guide" | "magazine";
  blurb: { en: string; fr: string };
  url: string;
}

/** Reviews, videos, forums and articles about a place, each a live search on the source itself. */
export function voicesFor(d: Destination, lang: "en" | "fr"): Voice[] {
  const place = d.name.split(/ & | and /)[0];
  const tag = place.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const site = (domain: string, extra = "") => `https://www.google.com/search?q=${q(`site:${domain} ${place} ${extra}`.trim())}`;
  return [
    { id: "tripadvisor", name: "Tripadvisor", kind: "reviews", blurb: { en: "Traveller reviews of hotels, restaurants and tours", fr: "Avis de voyageurs sur hôtels, restaurants et activités" }, url: `https://www.tripadvisor.${lang === "fr" ? "fr" : "com"}/Search?q=${q(place)}` },
    { id: "google", name: "Google Maps", kind: "reviews", blurb: { en: "Star ratings and recent reviews on the map", fr: "Notes et avis récents sur la carte" }, url: `https://www.google.com/maps/search/?api=1&query=${q(`${place} ${d.country}`)}` },
    { id: "tiktok", name: "TikTok", kind: "video", blurb: { en: "Short clips from people there this month", fr: "Vidéos courtes de gens sur place ce mois-ci" }, url: `https://www.tiktok.com/search?q=${q(`${place} honeymoon`)}` },
    { id: "instagram", name: "Instagram", kind: "photos", blurb: { en: `Latest #${tag} photos`, fr: `Dernières photos #${tag}` }, url: `https://www.instagram.com/explore/tags/${tag}/` },
    { id: "youtube", name: "YouTube", kind: "video", blurb: { en: "Travel vlogs and drone footage", fr: "Vlogs de voyage et images de drone" }, url: `https://www.youtube.com/results?search_query=${q(`${place} travel guide 4k`)}` },
    { id: "pinterest", name: "Pinterest", kind: "photos", blurb: { en: "Mood boards and itineraries", fr: "Planches d'inspiration et itinéraires" }, url: `https://www.pinterest.com/search/pins/?q=${q(`${place} honeymoon`)}` },
    { id: "reddit", name: "Reddit", kind: "forum", blurb: { en: "Honest trip reports and questions", fr: "Récits de voyage honnêtes et questions" }, url: `https://www.reddit.com/search/?q=${q(`${place} honeymoon`)}` },
    { id: "routard", name: "Le Routard", kind: "guide", blurb: { en: "The French guidebook's practical pages", fr: "Les pages pratiques du guide" }, url: site("routard.com") },
    { id: "lonelyplanet", name: "Lonely Planet", kind: "guide", blurb: { en: "Must-sees, neighbourhoods and tips", fr: "Incontournables, quartiers et conseils" }, url: site("lonelyplanet.com") },
    { id: "cnt", name: "Condé Nast Traveller", kind: "magazine", blurb: { en: "Hotel picks and features", fr: "Sélections d'hôtels et reportages" }, url: site("cntraveller.com", "hotels") },
    { id: "geo", name: "GEO", kind: "magazine", blurb: { en: "French travel magazine features", fr: "Reportages du magazine GEO" }, url: site("geo.fr") },
    { id: "wikivoyage", name: "Wikivoyage", kind: "guide", blurb: { en: "Free, community-written travel guide", fr: "Guide de voyage libre et collaboratif" }, url: `https://${lang}.wikivoyage.org/w/index.php?search=${q(d.guidePages[0] ?? place)}` },
  ];
}
