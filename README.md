# Sarah & Cédric's Honeymoon HQ

A honeymoon hub web app (Next.js) made by Marc as a gift. Browse 33 destinations by vibe, region, month, trip length,
budget, flight time, activity or stay type; open each guide from the big picture down to single cafes; compare,
vote (with Bridezilla's royal veto) and decide.

## Live data (all free, no API keys)

| Data | Source |
| --- | --- |
| Climate by month (last 3 years of real observations), sea temperature, 7-day forecast | Open-Meteo |
| Exchange rates | European Central Bank via Frankfurter, plus open.er-api.com |
| See, do, eat, drink, buy and sleep listings, practical country info | Wikivoyage (CC BY-SA) |
| Photos and summaries | Wikipedia / Wikimedia Commons |
| Nearby cafes, restaurants, bars, viewpoints, beaches, markets, spas | OpenStreetMap via Overpass |
| Visa requirements by passport | Passport Index dataset (github.com/ilyankou/passport-index-dataset) |

Responses are cached on Vercel's CDN (forecasts 30 minutes, rates 6 hours, guides a week, climate a month).
Curated honeymoon facts (vibe scores, best months, cost estimates, flight times) live in `src/data/destinations.ts`.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On vercel.com: Add New, Project, import the repository, press Deploy. No settings or environment variables are needed.
3. Share the link. On a phone, "Add to Home Screen" makes it look like an app.

Profiles, hearts, votes and the budget are saved in each browser (localStorage). Syncing between Sarah's and
Cédric's phones is planned for phase 2.
