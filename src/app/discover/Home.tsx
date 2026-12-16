"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ALL } from "@/data/destinations";
import { VIBE_FR, VIBE_LABELS, type Vibe } from "@/data/types";
import { dname, hoursLabel } from "@/lib/logic";
import { MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { LIVE, fmtDate } from "@/lib/live";
import { Icon, type IconName } from "@/components/Icon";
import { Photo, cx } from "@/components/ui";
import { VISA_SHORT } from "@/components/Visa";
import { usePhoto, useHeart } from "@/components/DestinationCard";
import { useExploreRows, type Row } from "./Workspace";
import { sectionHref } from "./nav";
import { Duel } from "./Playground";

/* ------------------------------------------------------------------ search state */

type Budget = "any" | "5" | "8" | "12" | "max";
type Hours = "any" | "3" | "6" | "10";
interface Search {
  budget: Budget;
  hours: Hours;
  vibe: Vibe | null;
  visa: boolean;
  direct: boolean;
}
const START: Search = { budget: "any", hours: "any", vibe: null, visa: false, direct: false };

/** Budget brackets for two, in euros. */
const BUDGETS: Record<Budget, [number, number] | null> = { any: null, "5": [0, 5000], "8": [0, 8000], "12": [0, 12000], max: [12000, 999999] };

function matches(r: Row, q: Search) {
  const b = BUDGETS[q.budget];
  if (b && (r.total < b[0] || r.total > b[1])) return false;
  if (q.hours !== "any" && r.hours > Number(q.hours)) return false;
  if (q.vibe && (r.d.vibes[q.vibe] ?? 0) < 3) return false;
  if (q.visa && r.visa?.level !== "easy") return false;
  if (q.direct && !r.d.direct) return false;
  return true;
}

/** The Catalogue tab with the same filters, so "Show all" never loses the search. */
function placesHref(q: Search, month: number, extra: Record<string, string> = {}) {
  const p: Record<string, string> = { ...extra };
  const b = BUDGETS[q.budget];
  if (b) p.b = `${b[0]},${Math.min(b[1], 60000)}`;
  if (q.hours !== "any") p.h = q.hours;
  if (q.vibe) p.v = q.vibe;
  if (q.visa) p.visa = "1";
  if (q.direct) p.direct = "1";
  return sectionHref("places", month, p);
}

/* ------------------------------------------------------------------ labels */

const VIBE_ICON: Partial<Record<Vibe, IconName>> = {
  beach: "wave",
  mountain: "route",
  city: "layers",
  culture: "book",
  food: "fork",
  romance: "heart",
  nature: "sun",
  wildlife: "camera",
  adventure: "compass",
  wellness: "drop",
  remote: "globe",
};
const CATEGORY_ORDER: Vibe[] = ["beach", "romance", "city", "culture", "food", "mountain", "nature", "wildlife", "adventure", "wellness", "remote"];

export function scoreWord(score: number, lang: "en" | "fr") {
  const w: [number, string, string][] = [
    [93, "Exceptional", "Exceptionnel"],
    [86, "Excellent", "Excellent"],
    [76, "Very good", "Très bien"],
    [60, "Good", "Bien"],
    [0, "Fair", "Correct"],
  ];
  const hit = w.find(([min]) => score >= min)!;
  return lang === "fr" ? hit[2] : hit[1];
}

function flag(code: string) {
  return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";
}

/* ------------------------------------------------------------------ page */

export function Home({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const router = useRouter();
  const { rows } = useExploreRows([month]);
  const [q, setQ] = useState<Search>(START);
  const set = (p: Partial<Search>) => setQ((x) => ({ ...x, ...p }));
  const M = MONTHS_LONG[lang][month - 1];

  // the month search is the page's month: it lives in the URL so every tab shares it
  const setMonth = (m: number) => router.replace(sectionHref("overview", m), { scroll: false });

  const hits = useMemo(() => rows.filter((r) => matches(r, q)), [rows, q]);
  const ranked = useMemo(() => [...hits].sort((a, b) => (b.rating === "avoid" ? -1 : 0) - (a.rating === "avoid" ? -1 : 0) || b.score - a.score || a.hours - b.hours), [hits]);
  const inSeason = ranked.filter((r) => r.rating !== "avoid");
  const count = (p: Partial<Search>) => rows.filter((r) => matches(r, { ...q, ...p })).length;

  const short = inSeason.filter((r) => r.hours <= 3.5);
  const noPapers = inSeason.filter((r) => r.visa?.level === "easy");
  const far = inSeason.filter((r) => r.hours >= 9);
  const theirs = ALL.filter((d) => s.shortlist.includes(d.id) || (s.hearts[d.id]?.length ?? 0) > 0);
  const theirRows = rows.filter((r) => theirs.some((d) => d.id === r.d.id)).sort((a, b) => b.score - a.score);

  const label = q.vibe ? (lang === "fr" ? VIBE_FR[q.vibe] : VIBE_LABELS[q.vibe]) : null;

  return (
    <div className="space-y-12 md:space-y-14">
      {/* ---------------------------------------------------------- search */}
      <section className="relative overflow-hidden rounded-[26px] bg-ink px-5 pt-8 pb-6 text-ivory md:px-10 md:pt-12 md:pb-9">
        <HeroBackdrop rows={inSeason.slice(0, 3)} />
        <div className="relative">
          <h1 className="display max-w-[18ch] text-[34px] leading-[1.05] md:text-[52px]">{tr("Find your honeymoon", "Trouvez votre lune de miel")}</h1>
          <p className="mt-2 text-[16px] text-ivory/75">
            {tr(`${ALL.length} places, scored for you two, with live weather, prices and visas.`, `${ALL.length} destinations notées pour vous deux, avec météo, prix et visas en direct.`)}
          </p>

          <div className="mt-6 grid gap-px overflow-hidden rounded-[18px] bg-line text-ink shadow-[0_18px_50px_-20px_rgba(0,0,0,.5)] sm:grid-cols-2 lg:grid-cols-[1.1fr_1.1fr_1fr_1.1fr_auto]">
            <Field icon="calendar" label={tr("When", "Quand")}>
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="field-select" aria-label={tr("Travel month", "Mois du voyage")}>
                {MONTHS_LONG[lang].map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <Field icon="wallet" label={tr("Budget for two", "Budget à deux")}>
              <select value={q.budget} onChange={(e) => set({ budget: e.target.value as Budget })} className="field-select" aria-label={tr("Budget for two", "Budget à deux")}>
                <option value="any">{tr(`Any budget (${count({ budget: "any" })})`, `Tous budgets (${count({ budget: "any" })})`)}</option>
                {(["5", "8", "12"] as Budget[]).map((b) => (
                  <option key={b} value={b}>
                    {tr(`Up to ${fmtMoney(Number(b) * 1000, lang)}`, `Jusqu'à ${fmtMoney(Number(b) * 1000, lang)}`)} ({count({ budget: b })})
                  </option>
                ))}
                <option value="max">{tr(`Dream trip, over ${fmtMoney(12000, lang)}`, `Voyage de rêve, plus de ${fmtMoney(12000, lang)}`)} ({count({ budget: "max" })})</option>
              </select>
            </Field>
            <Field icon="plane" label={tr("Flight from Paris", "Vol depuis Paris")}>
              <select value={q.hours} onChange={(e) => set({ hours: e.target.value as Hours })} className="field-select" aria-label={tr("Longest flight", "Vol le plus long")}>
                <option value="any">{tr(`Any length (${count({ hours: "any" })})`, `Toutes durées (${count({ hours: "any" })})`)}</option>
                {(["3", "6", "10"] as Hours[]).map((h) => (
                  <option key={h} value={h}>
                    {tr(`Up to ${h} h`, `Jusqu'à ${h} h`)} ({count({ hours: h })})
                  </option>
                ))}
              </select>
            </Field>
            <Field icon="sparkle" label={tr("Mood", "Ambiance")}>
              <select value={q.vibe ?? ""} onChange={(e) => set({ vibe: (e.target.value || null) as Vibe | null })} className="field-select" aria-label={tr("Mood", "Ambiance")}>
                <option value="">{tr("Anything", "Peu importe")}</option>
                {CATEGORY_ORDER.map((v) => (
                  <option key={v} value={v}>
                    {lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]} ({count({ vibe: v })})
                  </option>
                ))}
              </select>
            </Field>
            <Link
              href={placesHref(q, month)}
              scroll={false}
              className="flex items-center justify-center gap-2 bg-clay-500 px-6 py-4 text-[16px] font-semibold text-white transition-colors hover:bg-clay-600 sm:col-span-2 lg:col-span-1"
            >
              <Icon name="search" size={17} />
              <span className="num">{tr(`Show ${hits.length}`, `Voir les ${hits.length}`)}</span>
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[14.5px]">
            <Toggle on={q.visa} onClick={() => set({ visa: !q.visa })} icon="passport" text={tr("No visa for either of us", "Sans visa pour nous deux")} n={count({ visa: true })} />
            <Toggle on={q.direct} onClick={() => set({ direct: !q.direct })} icon="plane" text={tr("Direct flight", "Vol direct")} n={count({ direct: true })} />
            {JSON.stringify(q) !== JSON.stringify(START) && (
              <button onClick={() => setQ(START)} className="ml-1 font-semibold text-ivory/80 underline-offset-2 hover:underline">
                {tr("Reset", "Réinitialiser")}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- categories */}
      <nav aria-label={tr("Browse by mood", "Parcourir par ambiance")} className="scroll-x -mx-4 flex gap-2 px-4 md:mx-0 md:px-0">
        <Category on={!q.vibe} icon="grid" text={tr("All", "Tout")} n={count({ vibe: null })} onClick={() => set({ vibe: null })} />
        {CATEGORY_ORDER.map((v) => (
          <Category key={v} on={q.vibe === v} icon={VIBE_ICON[v] ?? "star"} text={lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]} n={count({ vibe: v })} onClick={() => set({ vibe: q.vibe === v ? null : v })} />
        ))}
      </nav>

      {/* ---------------------------------------------------------- rails */}
      <Rail
        title={label ? tr(`${label} in ${M}`, `${label} en ${M}`) : tr(`Top picks for ${M}`, `Le meilleur en ${M}`)}
        sub={tr("Ranked for you two: season, budget, flight and what you like", "Classé pour vous deux : saison, budget, vol et vos goûts")}
        all={inSeason.length}
        href={placesHref(q, month)}
        rows={inSeason.slice(0, 12)}
        month={month}
        empty={tr("Nothing matches. Loosen the budget or the flight time.", "Aucun résultat. Élargissez le budget ou la durée de vol.")}
        big
      />
      {theirRows.length > 0 && <Rail title={tr("Your favourites", "Vos favoris")} sub={tr("Hearted or shortlisted by one of you", "Aimés ou présélectionnés par l'un de vous")} all={theirRows.length} href={sectionHref("compare", month)} rows={theirRows.slice(0, 12)} month={month} />}
      <Rail title={tr("Short hop, long weekend feel", "Vol court, dépaysement total")} sub={tr("In season and under 3 h 30 from Paris", "En saison et à moins de 3 h 30 de Paris")} all={short.length} href={placesHref({ ...q, hours: "3" }, month, { h: "3.5" })} rows={short.slice(0, 12)} month={month} />
      <Rail title={tr("No paperwork for both of you", "Aucune démarche pour vous deux")} sub={tr("Both passports enter without a visa", "Les deux passeports entrent sans visa")} all={noPapers.length} href={placesHref({ ...q, visa: true }, month)} rows={noPapers.slice(0, 12)} month={month} />
      <Rail title={tr("The once-in-a-lifetime trip", "Le voyage d'une vie")} sub={tr("Far away, worth every hour of the flight", "Loin, mais chaque heure de vol en vaut la peine")} all={far.length} href={placesHref(q, month, { sort: "flight" })} rows={far.slice(0, 12)} month={month} />

      {/* ---------------------------------------------------------- tools */}
      <Tools month={month} rows={rows} />

      {/* ---------------------------------------------------------- can't decide */}
      <ThisOrThat month={month} />

      {/* ---------------------------------------------------------- data */}
      <DataStrip />
    </div>
  );
}

/* ------------------------------------------------------------------ search parts */

function Field({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <label className="relative flex min-w-0 cursor-pointer flex-col justify-center bg-white px-4 py-3 transition-colors focus-within:bg-linen/60 hover:bg-linen/40">
      <span className="flex items-center gap-1.5 text-[13px] font-semibold tracking-[.04em] text-ink-3 uppercase">
        <Icon name={icon} size={15} />
        {label}
      </span>
      {children}
      <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 bottom-3.5 text-ink-3" />
    </label>
  );
}

function Toggle({ on, onClick, icon, text, n }: { on: boolean; onClick: () => void; icon: IconName; text: string; n: number }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={cx(
        "flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-colors",
        on ? "border-ivory bg-ivory text-ink" : "border-ivory/30 text-ivory hover:border-ivory/70",
      )}
    >
      <Icon name={on ? "check" : icon} size={16} />
      {text}
      <span className={cx("num", on ? "text-ink-3" : "text-ivory/60")}>{n}</span>
    </button>
  );
}

/** Three in-season photos fade behind the search, so the hero is always a real place. */
function HeroBackdrop({ rows }: { rows: Row[] }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
      <div className="absolute inset-y-0 right-0 grid w-[55%] grid-cols-3 opacity-60">
        {rows.map((r) => (
          <BackdropPhoto key={r.d.id} r={r} />
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
    </div>
  );
}
function BackdropPhoto({ r }: { r: Row }) {
  const { data } = usePhoto(r.d, { width: 500 });
  return <Photo src={data?.src} alt="" className="h-full" sizes="20vw" />;
}

function Category({ on, icon, text, n, onClick }: { on: boolean; icon: IconName; text: string; n: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      disabled={!n && !on}
      className={cx(
        "flex min-w-[92px] shrink-0 flex-col items-center gap-1.5 rounded-[14px] border px-3 pt-3 pb-2.5 text-center transition-all disabled:opacity-40",
        on ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink-2 hover:-translate-y-0.5 hover:border-ink/40",
      )}
    >
      <Icon name={icon} size={20} />
      <span className="text-[14px] leading-tight font-semibold whitespace-nowrap">{text}</span>
      <span className={cx("num text-[13px]", on ? "text-ivory/60" : "text-ink-3")}>{n}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ rails */

function Rail({ title, sub, all, href, rows, month, empty, big }: { title: string; sub: string; all: number; href: string; rows: Row[]; month: number; empty?: string; big?: boolean }) {
  const { tr } = useT();
  const box = useRef<HTMLDivElement>(null);
  const nudge = (dir: 1 | -1) => box.current?.scrollBy({ left: dir * box.current.clientWidth * 0.85, behavior: "smooth" });
  if (!rows.length && !empty) return null;
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className={cx("font-semibold", big ? "text-[22px] md:text-[26px]" : "text-[19px] md:text-[21px]")}>{title}</h2>
          <p className="mt-0.5 text-[14.5px] text-ink-3">{sub}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {all > 0 && (
            <Link href={href} scroll={false} className="num mr-1 text-[14.5px] font-semibold text-ink hover:underline">
              {tr(`See all ${all}`, `Voir les ${all}`)}
            </Link>
          )}
          <button onClick={() => nudge(-1)} aria-label={tr("Previous", "Précédent")} className="hidden size-9 items-center justify-center rounded-full border border-line bg-white hover:border-ink/40 md:flex">
            <Icon name="chevronLeft" size={16} />
          </button>
          <button onClick={() => nudge(1)} aria-label={tr("Next", "Suivant")} className="hidden size-9 items-center justify-center rounded-full border border-line bg-white hover:border-ink/40 md:flex">
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      </div>
      {rows.length ? (
        <div ref={box} className="scroll-x -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 px-4 pb-2 md:mx-0 md:scroll-px-0 md:px-0">
          {rows.map((r, i) => (
            <PlaceCard key={r.d.id} r={r} month={month} big={big} priority={big && i < 4} />
          ))}
        </div>
      ) : (
        <p className="rounded-[14px] border border-dashed border-line px-5 py-8 text-center text-[15.5px] text-ink-3">{empty}</p>
      )}
    </section>
  );
}

/** One card, one layout everywhere: photo, season badge, heart, name, score, three facts, price. */
export function PlaceCard({ r, month, big, priority }: { r: Row; month: number; big?: boolean; priority?: boolean }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { data } = usePhoto(r.d, { width: big ? 500 : 330 });
  const heart = useHeart(r.d.id);
  const name = dname(r.d, lang);
  const M = MONTHS_LONG[lang][month - 1];
  const season =
    r.rating === "great"
      ? { text: tr(`Ideal in ${M}`, `Idéal en ${M}`), cls: "bg-sage-700 text-white" }
      : r.rating === "fine"
        ? { text: tr(`Good in ${M}`, `Bien en ${M}`), cls: "bg-white/90 text-ink" }
        : { text: tr(`Off season in ${M}`, `Hors saison en ${M}`), cls: "bg-ink/70 text-white" };
  const score = (r.score / 10).toFixed(1);
  const visa = r.visa?.level;

  return (
    <article className={cx("group relative shrink-0 snap-start", big ? "w-[78vw] sm:w-[300px] lg:w-[310px]" : "w-[66vw] sm:w-[250px]")}>
      <Link href={`/destinations/${r.d.id}`} className="block">
        <div className="relative">
          <Photo src={data?.src} alt={name} className={cx("rounded-[16px] transition-transform duration-500 group-hover:scale-[1.015]", big ? "aspect-[4/3.2]" : "aspect-[4/3]")} priority={priority} sizes="320px" />
          <span className={cx("absolute top-3 left-3 rounded-full px-2.5 py-1 text-[13px] font-semibold shadow-sm backdrop-blur", season.cls)}>{season.text}</span>
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[16.5px] font-semibold">
              {name} <span className="font-normal">{flag(r.d.countryCode)}</span>
            </h3>
            <p className="truncate text-[14.5px] text-ink-3">{r.d.country}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5" title={tr("Fit for you two, out of 10", "Adéquation pour vous deux, sur 10")}>
            {big && <span className="text-right text-[13.5px] leading-tight text-ink-3">{scoreWord(r.score, lang)}</span>}
            <span className="num rounded-[8px] bg-ink px-1.5 py-1 text-[14.5px] leading-none font-semibold text-ivory">{score}</span>
          </div>
        </div>
        <ul className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-2">
          {r.hi != null && (
            <li className="flex items-center gap-1">
              <Icon name="sun" size={15} className="text-ochre" />
              <span className="num">{r.hi}°</span>
            </li>
          )}
          <li className="flex items-center gap-1">
            <Icon name="plane" size={15} className="text-ink-3" />
            <span className="num">{hoursLabel(r.hours)}</span>
            {r.d.direct && <span className="text-ink-3">{tr("direct", "direct")}</span>}
          </li>
          {visa && (
            <li className={cx("flex items-center gap-1", visa === "easy" ? "text-sage-800" : visa === "hard" ? "text-clay-700" : "text-ink-2")}>
              <Icon name="passport" size={15} />
              {VISA_SHORT[visa][lang]}
            </li>
          )}
        </ul>
        <p className="mt-2 text-[14.5px] text-ink-3">
          <span className="num text-[16px] font-semibold text-ink">≈ {fmtMoney(Math.round(r.total / 100) * 100, lang)}</span> {tr(`for two, ${s.trip.nights} nights`, `à deux, ${s.trip.nights} nuits`)}
        </p>
      </Link>
      <button
        onClick={() => heart.toggle(name)}
        aria-pressed={heart.mine}
        aria-label={heart.mine ? tr("Remove from favourites", "Retirer des favoris") : tr("Add to favourites", "Ajouter aux favoris")}
        className="absolute top-2.5 right-2.5 flex size-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition-transform hover:scale-110 active:scale-95"
      >
        <Icon name="heart" size={17} className={heart.mine ? "fill-clay-500 text-clay-500" : "text-ink"} />
        {heart.theirs && <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-white bg-clay-500" title={tr("Your partner loves it", "Votre moitié adore")} />}
      </button>
    </article>
  );
}

/* ------------------------------------------------------------------ tools */

function Tools({ month, rows }: { month: number; rows: Row[] }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const M = MONTHS_LONG[lang][month - 1];
  const ideal = rows.filter((r) => r.rating === "great").length;
  const papers = rows.filter((r) => r.visa && r.visa.level !== "easy").length;
  const cheapest = rows.length ? Math.min(...rows.map((r) => r.total)) : 0;
  const tiles: { id: Parameters<typeof sectionHref>[0]; icon: IconName; title: string; stat: string }[] = [
    { id: "map", icon: "map", title: tr("Map", "Carte"), stat: tr(`${rows.length} places from Paris`, `${rows.length} lieux depuis Paris`) },
    { id: "when", icon: "calendar", title: tr("When to go", "Quand partir"), stat: tr(`${ideal} ideal in ${M}`, `${ideal} idéaux en ${M}`) },
    { id: "budget", icon: "wallet", title: tr("Budget", "Budget"), stat: tr(`From ${fmtMoney(Math.round(cheapest / 100) * 100, lang)} for two`, `Dès ${fmtMoney(Math.round(cheapest / 100) * 100, lang)} à deux`) },
    { id: "entry", icon: "passport", title: tr("Entry and visas", "Entrée et visas"), stat: tr(`${papers} need paperwork`, `${papers} demandent des démarches`) },
    { id: "compare", icon: "layers", title: tr("Compare", "Comparer"), stat: s.shortlist.length ? tr(`${s.shortlist.length} on your shortlist`, `${s.shortlist.length} présélectionnés`) : tr("Pick 2 to 4 places", "Choisissez 2 à 4 lieux") },
    { id: "inspiration", icon: "camera", title: tr("Inspiration wall", "Mur d'inspiration"), stat: tr("TikTok, Instagram, YouTube", "TikTok, Instagram, YouTube") },
  ];
  return (
    <section>
      <h2 className="mb-3 text-[19px] font-semibold md:text-[21px]">{tr("Plan it", "Planifier")}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <Link key={t.id} href={sectionHref(t.id, month)} scroll={false} className="group flex items-center gap-3 rounded-[14px] border border-line bg-white p-3.5 transition-colors hover:border-ink/40">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-linen text-ink transition-colors group-hover:bg-ink group-hover:text-ivory">
              <Icon name={t.icon} size={19} />
            </span>
            <span className="min-w-0">
              <span className="block text-[15.5px] font-semibold">{t.title}</span>
              <span className="num block truncate text-[14px] text-ink-3">{t.stat}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ThisOrThat({ month }: { month: number }) {
  const { tr } = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-[20px] border border-line bg-white">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 p-5 text-left">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-clay-100 text-clay-700">
          <Icon name="sparkle" size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{tr("Can't decide? Play this or that", "Indécis ? Jouez à « l'un ou l'autre »")}</span>
          <span className="block text-[14.5px] text-ink-3">{tr("Two photos, tap the one you prefer. A minute later you have your top 3.", "Deux photos, touchez votre préférée. Une minute plus tard, vous avez votre top 3.")}</span>
        </span>
        <Icon name="chevronDown" size={18} className={cx("shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-line p-4 md:p-6">
          <Duel month={month} />
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ data */

export function DataStrip() {
  const { tr, lang } = useT();
  const m = LIVE.meta;
  const items: { icon: IconName; what: string; who: string; when: string | null }[] = [
    { icon: "sun", what: tr("Weather by month", "Météo par mois"), who: `NASA POWER ${LIVE.climatePeriod || ""}`.trim(), when: fmtDate(m.climate?.at, lang) },
    { icon: "temp", what: tr("Highs and lows", "Maximales et minimales"), who: `Open-Meteo ${LIVE.tempsYear || ""}`.trim(), when: fmtDate(m.temps?.at, lang) },
    { icon: "euro", what: tr("Price level vs France", "Niveau des prix vs France"), who: "World Bank", when: fmtDate(m.prices?.at, lang) },
    { icon: "passport", what: tr("Visas for your passports", "Visas pour vos passeports"), who: "Passport Index", when: fmtDate(LIVE.visaDate ?? m.visa?.at, lang) },
    { icon: "shield", what: tr("Travel advice", "Conseils aux voyageurs"), who: "France Diplomatie", when: fmtDate(m.advisories?.at, lang) },
    { icon: "camera", what: tr("Photos, checked by hand", "Photos vérifiées à la main"), who: "Wikimedia Commons", when: fmtDate(m.heroes?.at ?? m.photos?.at, lang) },
  ];
  return (
    <section className="rounded-[20px] bg-linen/70 p-5 md:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sage-500 opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-sage-600" />
          </span>
          {tr("Live data behind every number", "Des données en direct derrière chaque chiffre")}
        </h2>
        <Link href="/sources" className="text-[14.5px] font-semibold hover:underline">
          {tr("How we score →", "Notre méthode →")}
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {items.map((it) => (
          <li key={it.what} className="flex items-start gap-2.5">
            <Icon name={it.icon} size={16} className="mt-0.5 shrink-0 text-ink-3" />
            <span className="min-w-0 text-[14px] leading-snug">
              <span className="block font-semibold text-ink">{it.what}</span>
              <span className="block text-ink-3">
                {it.who}
                {it.when ? ` · ${it.when}` : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The "Find your honeymoon" search card, used at the top of the Discover dashboard. */
export function SearchHero({ month }: { month: number }) {
  const { tr, lang } = useT();
  const router = useRouter();
  const { rows } = useExploreRows([month]);
  const [q, setQ] = useState<Search>(START);
  const set = (p: Partial<Search>) => setQ((x) => ({ ...x, ...p }));
  const setMonth = (m: number) => router.replace(sectionHref("overview", m), { scroll: false });
  const hits = useMemo(() => rows.filter((r) => matches(r, q)), [rows, q]);
  const inSeason = useMemo(() => hits.filter((r) => r.rating !== "avoid").sort((a, b) => b.score - a.score), [hits]);
  const count = (p: Partial<Search>) => rows.filter((r) => matches(r, { ...q, ...p })).length;
  return (
      <section className="relative overflow-hidden rounded-[26px] bg-ink px-5 pt-8 pb-6 text-ivory md:px-10 md:pt-12 md:pb-9">
        <HeroBackdrop rows={inSeason.slice(0, 3)} />
        <div className="relative">
          <h1 className="display max-w-[18ch] text-[34px] leading-[1.05] md:text-[52px]">{tr("Find your honeymoon", "Trouvez votre lune de miel")}</h1>
          <p className="mt-2 text-[16px] text-ivory/75">
            {tr(`${ALL.length} places, scored for you two, with live weather, prices and visas.`, `${ALL.length} destinations notées pour vous deux, avec météo, prix et visas en direct.`)}
          </p>

          <div className="mt-6 grid gap-px overflow-hidden rounded-[18px] bg-line text-ink shadow-[0_18px_50px_-20px_rgba(0,0,0,.5)] sm:grid-cols-2 lg:grid-cols-[1.1fr_1.1fr_1fr_1.1fr_auto]">
            <Field icon="calendar" label={tr("When", "Quand")}>
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="field-select" aria-label={tr("Travel month", "Mois du voyage")}>
                {MONTHS_LONG[lang].map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <Field icon="wallet" label={tr("Budget for two", "Budget à deux")}>
              <select value={q.budget} onChange={(e) => set({ budget: e.target.value as Budget })} className="field-select" aria-label={tr("Budget for two", "Budget à deux")}>
                <option value="any">{tr(`Any budget (${count({ budget: "any" })})`, `Tous budgets (${count({ budget: "any" })})`)}</option>
                {(["5", "8", "12"] as Budget[]).map((b) => (
                  <option key={b} value={b}>
                    {tr(`Up to ${fmtMoney(Number(b) * 1000, lang)}`, `Jusqu'à ${fmtMoney(Number(b) * 1000, lang)}`)} ({count({ budget: b })})
                  </option>
                ))}
                <option value="max">{tr(`Dream trip, over ${fmtMoney(12000, lang)}`, `Voyage de rêve, plus de ${fmtMoney(12000, lang)}`)} ({count({ budget: "max" })})</option>
              </select>
            </Field>
            <Field icon="plane" label={tr("Flight from Paris", "Vol depuis Paris")}>
              <select value={q.hours} onChange={(e) => set({ hours: e.target.value as Hours })} className="field-select" aria-label={tr("Longest flight", "Vol le plus long")}>
                <option value="any">{tr(`Any length (${count({ hours: "any" })})`, `Toutes durées (${count({ hours: "any" })})`)}</option>
                {(["3", "6", "10"] as Hours[]).map((h) => (
                  <option key={h} value={h}>
                    {tr(`Up to ${h} h`, `Jusqu'à ${h} h`)} ({count({ hours: h })})
                  </option>
                ))}
              </select>
            </Field>
            <Field icon="sparkle" label={tr("Mood", "Ambiance")}>
              <select value={q.vibe ?? ""} onChange={(e) => set({ vibe: (e.target.value || null) as Vibe | null })} className="field-select" aria-label={tr("Mood", "Ambiance")}>
                <option value="">{tr("Anything", "Peu importe")}</option>
                {CATEGORY_ORDER.map((v) => (
                  <option key={v} value={v}>
                    {lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]} ({count({ vibe: v })})
                  </option>
                ))}
              </select>
            </Field>
            <Link
              href={placesHref(q, month)}
              scroll={false}
              className="flex items-center justify-center gap-2 bg-clay-500 px-6 py-4 text-[16px] font-semibold text-white transition-colors hover:bg-clay-600 sm:col-span-2 lg:col-span-1"
            >
              <Icon name="search" size={17} />
              <span className="num">{tr(`Show ${hits.length}`, `Voir les ${hits.length}`)}</span>
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[14.5px]">
            <Toggle on={q.visa} onClick={() => set({ visa: !q.visa })} icon="passport" text={tr("No visa for either of us", "Sans visa pour nous deux")} n={count({ visa: true })} />
            <Toggle on={q.direct} onClick={() => set({ direct: !q.direct })} icon="plane" text={tr("Direct flight", "Vol direct")} n={count({ direct: true })} />
            {JSON.stringify(q) !== JSON.stringify(START) && (
              <button onClick={() => setQ(START)} className="ml-1 font-semibold text-ivory/80 underline-offset-2 hover:underline">
                {tr("Reset", "Réinitialiser")}
              </button>
            )}
          </div>
        </div>
      </section>
  );
}
