# Honeymoon HQ

A private honeymoon headquarters, made by Marc as a Christmas gift for Sarah and Cédric. It takes the couple
from "we know nothing" to "everything is booked and we know every detail", in five stages:

1. **Dream**: Discover 103 destinations as cards, on a world map or as a seasons calendar, filtered by mood,
   region, month, length, budget and travel time. Every destination has a live guide.
2. **Narrow down**: hearts (with matches when both love a place), then a shortlist.
3. **Choose**: each partner ranks the shortlist privately (drag and drop, with vetoes), then an agreement view,
   a side-by-side comparison and a lock-in.
4. **Plan**: a trip board (idea → shortlisted → chosen → booked → confirmed), day by day itinerary, route map,
   budget against actual, documents and to-dos generated from the passports and dates, packing list.
5. **Ready**: countdowns, every booking reference in one place.

English and French throughout. Each partner can keep their own language.

## Marc's gift setup

`src/config/gift.ts` holds what the couple sees the first time: names, nicknames, wedding date and place, home
airport, nationalities and Marc's note. They can change everything in the app, and "Restore Marc's setup" in the
account center brings it back. **Fill in both nationalities there before sharing** (ISO codes like `FR`, `DZ`),
so visas work from the first click. Never put passport numbers anywhere.

## Deploy on Vercel

1. vercel.com → Add New → Project → import `mrchzrbd/Bridezilla` → Deploy.
2. Optional but recommended, in Project → Settings → Environment Variables, then redeploy:

| Variable | What it does | Where to get it |
| --- | --- | --- |
| `SUPABASE_URL` | Shared space so both phones see the same hearts, rankings and board | Supabase project → Project Settings → API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Lets the app's server read and write that space (never sent to browsers) | Project Settings → API Keys: a `sb_secret_…` key, or the legacy `service_role` key |
| `HQ_SPACE_ID` | Optional name of the space, default `honeymoon` | Any word |
| `UNSPLASH_ACCESS_KEY` | Nicer photos on destination guides (Wikimedia is used otherwise) | unsplash.com/developers → New Application → Access Key |

Supabase setup (free plan): create a project, open **SQL Editor**, paste `supabase/schema.sql` and run it.
Without these variables the app still works, saving on each device.

## Live data

| Data | Source |
| --- | --- |
| Climate by month (3 years of observations), sea temperature, 7-day forecast | Open-Meteo |
| Exchange rates | European Central Bank via Frankfurter, plus open.er-api.com |
| See, do, eat, drink, buy and sleep listings, practical country info | Wikivoyage (CC BY-SA) |
| Photos and summaries (English and French) | Unsplash, Wikipedia, Wikimedia Commons |
| Maps | OpenFreeMap tiles, OpenStreetMap data, MapLibre |
| Visa requirements by passport | Passport Index dataset |

Curated facts (vibe scores, best months, cost estimates, flight times from Paris) live in `src/data/`.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
```
