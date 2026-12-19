# Wedding music

A shared planner for the wedding playlists, built on Apple Music.
Songs are organised by moment (cocktail, zaffe entrance, dinner, first dance, dabke, party…),
tagged by language (Lebanese/Arabic, Armenian, French, English), voted on by the team,
ordered for the DJ, and exported as a printable DJ sheet, a spreadsheet or Apple Music playlists.

## What's in it

- **Plan**: the run of show with clock times; each moment shows how full it is against its length and its language mix.
- **Moment pages**: drag to order, start time per song, energy, language, votes, must-play, DJ notes, "more like this" suggestions.
- **Find songs** (`/` or ⌘K): Apple Music catalogue search, or paste an Apple Music song link. Duplicate and do-not-play warnings.
- **Discover**: suggestions grown from the team's picks (Deezer's related-artist graph, plus Last.fm similar tracks with a key), Apple Music charts for Lebanon, Armenia, France, UK, US, and starter searches per moment.
- **Votes**: guests propose, everyone votes, editors approve.
- **DJ sheet**: print/PDF, CSV, copy as text, save to Apple Music, full JSON backup.
- **Team**: people add themselves from the link (no email). Owner / editor / guest roles.

## Deploy (Vercel, free)

1. Import this repo in Vercel. No settings needed to start: it runs in "this device only" mode.
2. Shared storage (so everyone sees the same plan): create a free Supabase project (or reuse one), run `supabase/schema.sql`, then add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel.
3. Optional:
   - `MUSIC_PASSCODE`: a share code people type once per device.
   - `LASTFM_API_KEY`: better track-level suggestions (free key at last.fm/api).
   - `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`: a MusicKit key from an Apple Developer account (99 $/year). Unlocks full-song playback for Apple Music subscribers and "Save to Apple Music" playlists. Without it, everyone gets 30-second previews and "open in Apple Music" links.

## Develop

```
npm install
npm run dev
```
