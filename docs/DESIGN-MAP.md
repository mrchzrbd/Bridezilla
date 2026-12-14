# Honeymoon HQ: where each design item appears

This page maps every item from Marc's four lists to the place in the app where you can see it.

## 20 components

| # | Component | Where to see it |
|---|---|---|
| 1 | Bottom sheet | Phone: open any item on **Our trip → Board**, or the ☰ menu. Drag the handle down to close it. |
| 2 | Drawer | Desktop: the same item editor slides in from the right side. |
| 3 | Modal dialog | **Together → Swipe**: the "It's a match!" dialog. Also the photo viewer on destination pages. |
| 4 | Toast notification | Add a place to the shortlist: a toast appears with a "View" button. Deleting a plan item shows a toast with "Undo". |
| 5 | Mega menu | Desktop: hover **Explore** in the top bar. It has columns by mood, region, month, plus shortcuts. |
| 6 | Popover | The avatar menu at the top right: language, account, switch traveller, sync status. |
| 7 | Tooltip | Hover the "≈ €" price on any destination card. |
| 8 | Hamburger menu | Phone: the ☰ button at the top left. |
| 9 | Accordion | Destination → **Practical** tab. |
| 10 | Stepper | First run: the 3-step setup review (wedding, the two of you, the trip). |
| 11 | Segmented control | Explore: switch between Cards, Map and Seasons. Also the language switcher. |
| 12 | Toggle switch | Explore → Filters ("Within budget", "Direct flight from Paris"). Also the account settings. |
| 13 | Carousel | Home: "Ideas for you two" and "It's a match". |
| 14 | Range slider | Explore → Filters (trip length, flight time), with a value bubble. Also the budget simulator. |
| 15 | Chips | Explore: the mood chips under the search bar. |
| 16 | Breadcrumbs | The top of every destination and guide page. |
| 17 | Skeleton screen | Photos, weather and places while they load. |
| 18 | Pagination | The bottom of Explore, 24 per page. |
| 19 | Badges | Visa status, "Great in July", flight time and price on every card. |
| 20 | Empty state | **Our trip** before anything is added, and Together → Swipe once every card has been seen. |

## 20 transitions

| # | Transition | Where to see it |
|---|---|---|
| 1 | 3D tilt | Home: the first card in "Ideas for you two" tilts toward the cursor. |
| 2 | Number pop-in | Home: the countdown numbers. Also the match counter and today's temperature on a destination page. |
| 3 | Text state swaps | Destination: "Add to shortlist" changes to "On our shortlist". |
| 4 | Confetti burst | Opening the gift, every new match, and locking in the destination. |
| 5 | Gooey plus reveal | **Our trip**: the orange + at the bottom right melts into Flight, Stay, Activity and Restaurant. |
| 6 | Icon swap | Destination: the shortlist button's + spins into a ✓. Also the gooey + turns into an ×. |
| 7 | Success check | Destination: the check that draws itself after adding to the shortlist. |
| 8 | Avatar group hover | Together → Rank and Our trip: the avatars fan out on hover. |
| 9 | Card stack hover | Home: the "Swipe together" card. The three photos fan out on hover. |
| 10 | Error state shake | Save a plan item without a name: the field shakes. |
| 11 | Input clear with dissolve | Explore search: type something, then click × and the text dissolves. |
| 12 | Skeleton loader and reveal | Every photo blurs into focus as it loads. |
| 13 | Text reveal | The destination title rises in on each destination page. |
| 14 | Shimmer text | Destination: "Fetching today's weather…" while the live weather loads. |
| 15 | Organic shimmer | Empty states: the soft blob that breathes behind the icon. |
| 16 | Dropdown menu morph | The avatar popover grows out of the avatar. |
| 17 | Toast open/close | Every toast slides in and out. |
| 18 | Like button | Every ♥: it bursts, and a green dot shows when your partner liked it too. |
| 19 | Learn more hover | Any "See all →" link: the underline draws in and the arrow nudges right. |
| 20 | Checkbox check | Home "To do next" and Our trip → Documents: the tick draws itself and the text strikes through. |

## 17 polish tips

| # | Tip | How it's applied |
|---|---|---|
| 1 | Fewer alignment lines | One 1240 px column, one left edge per page, and cards on a single grid. |
| 2 | Meta tags + preview image | Title, description and a branded preview image (`public/og.png`) when the link is shared. Pages are set to noindex. |
| 3 | 24 fps or more | All motion uses transform and opacity only, so it runs on the GPU. |
| 4 | All shades the same hue | The sage scale (50–900) and the clay scale (50–900). Each grey is a warm grey from the same family. |
| 5 | Buttons on one line | `.btn` has `white-space: nowrap`. |
| 6 | Eased gradients | Photo overlays use `.scrim-b` and `.scrim-b-soft`, multi-stop eased curves instead of linear fades. |
| 7 | Slashed zeros in code | `code`, `kbd` and `.mono` use `slashed-zero`. |
| 8 | Fade overlaps as a group | Modals and sheets fade their backdrop and panel together. Stacked swipe cards fade as one deck. |
| 9 | Highlights stick out | Clay is used only for what matters: matches, the "+" button and the current step. |
| 10 | Use my design system | Tokens live in `globals.css`: colours, radii, shadows and easing. |
| 11 | Keep the focus ring | Every control has a sage `:focus-visible` ring. Keyboard users get ← and → to swipe. |
| 12 | Nothing scrolls sideways | `overflow-x: clip` on the page. Checked at 390 px wide. |
| 13 | No thin small text | Nothing is smaller than 11.5 px. Small labels are semibold. |
| 14 | Urgency in words | Tasks say "Late · 20 Jan" in red rather than relying on colour alone. |
| 15 | Full screens in svh | Full-height screens (gift reveal, destination hero) use `svh`, so the phone address bar never cuts them off. |
| 16 | Tint shadows on color | Clay buttons cast a clay-tinted shadow, and dark buttons cast an ink-tinted shadow. |
| 17 | Hang the quote marks | Marc's note: the opening « or " sits in the margin, so the text edge stays straight. |

## Backgrounds used (from the 22)

| Background | Where |
|---|---|
| Grainy gradients | Home hero, gift reveal, match dialog |
| Blurred photos | Home hero: the photo of the place on your mind, blurred under the greeting |
| Paper texture | Gift reveal and setup screens |
| Contour lines | Empty states, mega-menu shortcut, "Swipe together" card |
| Square-dot grid | The swipe deck's stage |
| Halftone | Behind "It's a match" on Home |
| Felt texture | Home: behind the boarding pass |
| 16 board backgrounds | Planner → Background: grainy sage, grainy terracotta, felt, fluted glass, thermal, water ripples, speckled graphite, blueprint, paper, contour lines, cloud sky, pixel mosaic, stippled, dot grid, iridescent, ASCII |

## Live data

| What | Source | Where |
|---|---|---|
| Weather now and the next 7 days | Open-Meteo | Home "Right now over there", top of each destination |
| Climate by month | Open-Meteo archive | Destination → Weather, Explore → Seasons |
| Exchange rates | ECB via Frankfurter (open.er-api fallback) | Home tiles, destination facts, Budget |
| Visa rules for both passports | Passport Index dataset | Every card badge, destination → Entry, Documents tasks |
| Places to see, eat, sleep | Wikivoyage | Destination → Places |
| Photos and summaries | Wikipedia / Wikimedia Commons (Unsplash if a key is set) | Everywhere |
| Local time | Open-Meteo time zone | Home tiles, destination |

## v3 (14 Dec): Planner and anti-"AI look" pass

**Menu:** Home · Explore · Together · Planner · Trip. Together has 4 tabs (Swipe, Matches, Rank, Compare & decide). Trip has 5 (Bookings, Day by day, Map, Budget, Papers & packing).

**Planner** (`/board`), built like Trello:
- Boards with lists and cards, drag and drop between lists (confetti when a card lands in the "done" list), add/rename/delete lists, inline "Add a card" that shakes when empty.
- Card: labels, who (Sarah/Cédric), due date with "Late" in words, cover colour or the destination photo, checklist with progress bar, notes, link and cost (accordion), comments, a ♥ vote, archive with Undo toast, delete with confirm. Opens as a drawer on desktop, a bottom sheet on phones.
- Views: Board, Calendar (all boards, wedding and trip days marked), Table (sortable, paginated), Notes (sticky-note wall, pin, colours).
- Filter popover: search with dissolve clear, label chips, people, due segmented control.
- 6 templates: Honeymoon plan (seeded for them, with real starter cards and dates), Wedding → honeymoon week, Payments, Ideas & inspiration, Thank-yous & gifts, Blank.
- Destination pages have "Add to the Planner"; search (Ctrl K) finds cards and notes.

**For-you engine** (`src/lib/suggest.ts`): month, budget and trip length, plus taste learned from every yes, match, shortlist, rank, "not for us" and veto, the partner's yeses, flight-length preferences and the must-have / never lists. Each pick shows up to 3 short reasons ("Cédric said yes", "Like Azores", "Great in July"). Same ranking on Home, Explore and the swipe deck. Visas never lower a score.

**AI-look fixes** (from published "AI slop" pattern lists): removed the hero metric row, the stat rings, the identical card grids, icon-above-heading cards, repeated eyebrow + title + subtitle on every section and most explanatory sub-lines. Home is now a boarding pass (route, date, budget, countdown, gate = stage, next step), one combined to-do list, a board peek, pinned notes, an editorial pick (one big, four rows) and a plain reading list.
