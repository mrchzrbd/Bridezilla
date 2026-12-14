"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BY_ID } from "@/data/destinations";
import { REGION_FR, VIBE_FR, VIBE_LABELS, type Destination, type Level, type Vibe } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS, MONTHS_LONG, fmtMoney, fmtNum, useT } from "@/lib/i18n";
import {
  LEVEL_LABEL, SIGNAL_LABEL, description, estimateTotal, flightPerPerson, hoursLabel, monthRating, signals, similar, tagline, timeDiffLabel, type LikeBut, dname } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { useFetch } from "@/lib/useFetch";
import { uid, type ItemKind } from "@/lib/model";
import { LISTING_KINDS, type Listing, type ListingKind } from "@/lib/wikivoyage";
import { Icon, type IconName } from "@/components/Icon";
import { Accordion, Carousel, Crumbs, Empty, HeartButton, IconSwap, Modal, Photo, PopNumber, SwapText, Range, Segmented, Skeleton, SuccessCheck, Tabs, Tip, cx } from "@/components/ui";
import { DestinationCard, useHeart, usePhoto } from "@/components/DestinationCard";
import { LiveDot, WeekStrip, localTime, useForecast, useNow, wmo } from "@/components/Live";
import { MapView, type MapPoint } from "@/components/MapView";
import { usePlanner } from "@/app/board/usePlanner";
import { HONEYMOON_BOARD_ID, liveLists } from "@/lib/boards";
import { VisaBadge, VisaDetail, useCoupleVisa } from "@/components/Visa";

type Tab = "overview" | "weather" | "budget" | "entry" | "places" | "practical" | "similar";

export function DestinationGuide({ id }: { id: string }) {
  const d = BY_ID[id];
  const { s, me, partner, update, toast } = useStore();
  const { tr, lang } = useT();
  const [tab, setTab] = useState<Tab>("overview");
  const photo = usePhoto(d, { n: 8, q: `${d.name} ${d.country}` });
  const heart = useHeart(d.id);
  const visa = useCoupleVisa([d]);
  const v = visa.get(d);
  const inShort = s.shortlist.includes(d.id);
  const [justAdded, setJustAdded] = useState(false);

  const toggleShortlist = () => {
    update(
      (p) => ({ ...p, shortlist: inShort ? p.shortlist.filter((x) => x !== d.id) : [...p.shortlist, d.id] }),
      inShort ? undefined : { en: `shortlisted ${d.name}`, fr: `a sélectionné ${dname(d, "fr")}` },
    );
    if (!inShort) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1600);
      toast({ text: tr(`${d.name} is on the shortlist`, `${dname(d, "fr")} est dans la sélection`), tone: "success", action: { label: tr("View", "Voir"), run: () => (location.href = "/shortlist") } });
    }
  };

  const gallery = photo.data?.gallery ?? [];
  const hero = gallery[0] ?? (photo.data?.src ? { src: photo.data.src, credit: photo.data.credit ?? "", link: photo.data.creditLink ?? "" } : null);

  return (
    <article>
      <Crumbs
        items={[
          { label: tr("Explore", "Explorer"), href: "/discover" },
          { label: lang === "fr" ? REGION_FR[d.region] : d.region, href: `/discover?region=${encodeURIComponent(d.region)}` },
          { label: d.name },
        ]}
      />

      {/* Hero */}
      <div className="relative -mx-4 overflow-hidden md:mx-0 md:rounded-[var(--radius-xl)]">
        <Photo src={photo.loading ? undefined : hero?.src ?? null} alt={dname(d, lang)} credit={hero?.credit} creditLink={hero?.link} className="h-[46svh] min-h-[320px] w-full md:h-[480px]" priority />
        <div className="pointer-events-none absolute inset-0 scrim-b" />
        <div className="absolute right-0 bottom-0 left-0 p-5 text-white md:p-9">
          <p className="mb-2 text-[13.5px] font-medium opacity-90">
            {flag(d.countryCode)} {countryName(d.countryCode, lang)}
          </p>
          <h1 className="display text-[38px] leading-[1.02] md:text-[64px]" style={{ animation: "text-reveal 700ms var(--ease-out) both" }}>
            {dname(d, lang)}
          </h1>
          <p className="mt-2 max-w-xl text-[15.5px] opacity-90 md:text-[17px]">{tagline(d, lang)}</p>
        </div>
      </div>

      {/* Live right now */}
      <LiveNow d={d} gallery={gallery} />

      {/* Action and facts bar */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-wrap gap-2">
          <Fact icon="plane" label={tr("Travel time", "Trajet")} value={`${hoursLabel(d.flightHours)}${d.direct ? tr(" · direct", " · direct") : ""}`} />
          <Fact icon="clock" label={tr("Time difference", "Décalage")} value={timeDiffLabel(d.timeDiff, lang)} />
          <Fact icon="sun" label={tr("Best months", "Meilleurs mois")} value={d.bestMonths.map((m) => MONTHS[lang][m - 1]).join(", ")} />
          <Fact icon="wallet" label={tr(`${s.trip.nights} nights for two`, `${s.trip.nights} nuits à deux`)} value={`≈ ${fmtMoney(Math.round(estimateTotal(d, s.trip.nights, s.trip.level) / 100) * 100, lang)}`} />
          <Rate currency={d.currency} />
          {signals(d).map((x) => (
            <span key={x} className="badge badge-sage h-auto self-center py-1">{SIGNAL_LABEL[x][lang]}</span>
          ))}
        </div>
        <aside className="card p-4 lg:sticky lg:top-20 lg:row-span-2 lg:self-start">
          <div className="flex items-center gap-3">
            <HeartButton on={heart.mine} partnerOn={heart.theirs} onToggle={() => heart.toggle(dname(d, lang))} label={tr("Heart", "Aimer")} />
            <div className="text-[13px] leading-snug text-ink-3">
              {heart.mine && heart.theirs
                ? tr("You both love it", "Vous l'aimez tous les deux")
                : heart.theirs && partner
                  ? tr(`${partner.name} hearted it`, `${partner.name} l'a aimé`)
                  : heart.mine
                    ? tr("You hearted it", "Vous l'avez aimé")
                    : tr("Heart it to keep it in mind", "Un cœur pour s'en souvenir")}
            </div>
          </div>
          <button className={cx("btn btn-lg mt-3 w-full", inShort ? "btn-secondary" : "btn-primary")} onClick={toggleShortlist}>
            {justAdded ? <SuccessCheck size={20} /> : <IconSwap on={inShort} a="plus" b="check" />}
            <SwapText>{inShort ? tr("On our shortlist", "Dans notre sélection") : tr("Add to shortlist", "Ajouter à la sélection")}</SwapText>
          </button>
          <ToPlanner d={d} />
          <label className="mt-4 block">
            <span className="label">{tr("Our notes", "Nos notes")}</span>
            <textarea
              className="field min-h-[72px] text-[14px]"
              placeholder={tr("Why we like it, questions, ideas…", "Pourquoi on aime, questions, idées…")}
              value={s.notes[d.id] ?? ""}
              onChange={(e) => update((p) => ({ ...p, notes: { ...p.notes, [d.id]: e.target.value } }))}
            />
          </label>
          {v && (
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-ink-3">{tr("Entry for you two", "Entrée pour vous deux")}</span>
              <button onClick={() => setTab("entry")}>
                <VisaBadge level={v.level} lang={lang} />
              </button>
            </div>
          )}
          {me && !v && visa.missingNationality.length > 0 && (
            <Link href="/account#travellers" className="mt-3 block border-t border-line pt-3 text-[13px] font-medium text-sage-700">
              {tr("Add nationalities to check visas →", "Ajoutez les nationalités pour les visas →")}
            </Link>
          )}
        </aside>

        <div className="min-w-0">
          <div className="sticky top-16 z-20 -mx-4 bg-ivory/90 px-4 backdrop-blur-xl md:mx-0 md:px-0">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "overview", label: tr("Overview", "Aperçu") },
                { value: "weather", label: tr("Weather", "Météo") },
                { value: "budget", label: tr("Budget", "Budget") },
                { value: "entry", label: tr("Entry & visas", "Entrée et visas") },
                { value: "places", label: tr("Places", "Adresses") },
                { value: "practical", label: tr("Practical", "Pratique") },
                { value: "similar", label: tr("Similar", "Similaires") },
              ]}
            />
          </div>
          <div key={tab} className="pt-6" style={{ animation: "fade-up 260ms both" }}>
            {tab === "overview" && <Overview d={d} gallery={gallery} extract={photo.data?.extract} page={photo.data?.page} loading={photo.loading} />}
            {tab === "weather" && <Weather d={d} />}
            {tab === "budget" && <Budget d={d} />}
            {tab === "entry" && (
              <div className="card p-5">
                {v ? <VisaDetail v={v} lang={lang} /> : visa.loading ? <Skeleton className="h-16" /> : (
                  <p className="text-[14px] text-ink-3">{tr("Add both nationalities in the traveller profiles to see the live entry rules.", "Ajoutez vos deux nationalités dans les profils pour voir les règles d'entrée en direct.")}</p>
                )}
                <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-ink-3">
                  {tr("Live from the open Passport Index dataset. Always confirm on the official government site before booking.", "En direct depuis le jeu de données ouvert Passport Index. Confirmez toujours sur le site officiel avant de réserver.")}{" "}
                  <Link href="/guides/entry-rules" className="font-medium text-sage-700 underline">{tr("How entry rules work", "Comment marchent les règles d'entrée")}</Link>
                </p>
              </div>
            )}
            {tab === "places" && <Places d={d} />}
            {tab === "practical" && <Practical d={d} />}
            {tab === "similar" && <Similar d={d} />}
          </div>
        </div>
      </div>
    </article>
  );
}

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex min-w-[140px] flex-1 items-center gap-3 rounded-[var(--radius-md)] bg-white px-3.5 py-2.5 shadow-[var(--shadow-1)]">
      <Icon name={icon} className="shrink-0 text-sage-600" />
      <div className="min-w-0">
        <p className="text-[11.5px] text-ink-3">{label}</p>
        <p className="num text-[14px] leading-snug font-semibold">{value}</p>
      </div>
    </div>
  );
}

function Rate({ currency }: { currency: string }) {
  const { tr, lang } = useT();
  const { data } = useFetch<{ rates: Record<string, number>; date: string }>(currency === "EUR" ? null : "/api/rates");
  if (currency === "EUR") return <Fact icon="euro" label={tr("Currency", "Monnaie")} value="Euro" />;
  const r = data?.rates[currency];
  return <Fact icon="euro" label={tr("Live rate", "Taux du jour")} value={r ? `1 € = ${fmtNum(r, lang, r < 10 ? 2 : 0)} ${currency}` : currency} />;
}

/* ------------------------------------------------------------------ */
function Overview({ d, gallery, extract, page, loading }: { d: Destination; gallery: { src: string; thumb: string; credit: string; link: string; alt: string }[]; extract?: string; page?: string; loading: boolean }) {
  const { tr, lang } = useT();
  const desc = description(d, lang);
  const vibes = (Object.entries(d.vibes) as [Vibe, number][]).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        {desc && <p className="display text-[20px] leading-relaxed text-ink-2 md:text-[22px]">{desc}</p>}
        {loading ? (
          <div className="mt-4 space-y-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>
        ) : extract ? (
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            {extract}{" "}
            {page && <a href={page} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-sage-700 underline">Wikipedia</a>}
          </p>
        ) : null}
      </section>

      <section>
        <p className="eyebrow mb-3">{tr("Mood", "Ambiance")}</p>
        <div className="flex flex-wrap gap-2">
          {vibes.map(([v, n]) => (
            <span key={v} className="chip">
              {lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]}
              <span className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <span key={i} className={cx("h-1.5 w-1.5 rounded-full", i < n ? "bg-sage-600" : "bg-sand")} />)}</span>
            </span>
          ))}
        </div>
      </section>

      {gallery.length > 1 && (
        <section>
          <p className="eyebrow mb-3">{tr("Pictures", "Photos")}</p>
          <Carousel label={tr("Photo gallery", "Galerie photo")}>
            {gallery.slice(1).map((g) => (
              <Photo key={g.src} src={g.thumb} alt={g.alt} credit={g.credit} creditLink={g.link} className="aspect-[4/3] w-[280px] rounded-[var(--radius-md)] md:w-[340px]" />
            ))}
          </Carousel>
        </section>
      )}

      {(d.highlights?.length || d.activities?.length) && (
        <section className="grid gap-4 md:grid-cols-2">
          {d.highlights?.length ? <ListCard icon="star" title={tr("Don't miss", "À ne pas manquer")} items={d.highlights} /> : null}
          {d.activities?.length ? <ListCard icon="ticket" title={tr("Things to do together", "À faire à deux")} items={d.activities} /> : null}
          {d.foods?.length ? <ListCard icon="fork" title={tr("Taste", "À goûter")} items={d.foods} /> : null}
          {d.stayTypes?.length ? <ListCard icon="bed" title={tr("Where couples stay", "Où dorment les couples")} items={d.stayTypes} /> : null}
        </section>
      )}

      {d.romance && (
        <section className="bg-grain-clay rounded-[var(--radius-lg)] p-6 text-white md:p-8">
          <p className="eyebrow mb-2 text-white/70">{tr("The honeymoon moment", "Le moment lune de miel")}</p>
          <p className="display text-[22px] leading-snug md:text-[26px]">{d.romance}</p>
        </section>
      )}

      {d.watchOut?.length ? (
        <section className="rounded-[var(--radius-lg)] bg-ochre-50 p-5">
          <p className="mb-2 flex items-center gap-2 font-semibold text-[#5d4310]"><Icon name="alert" size={17} /> {tr("Good to know", "Bon à savoir")}</p>
          <ul className="list-disc space-y-1 pl-5 text-[14px] text-[#5d4310]">{d.watchOut.map((w) => <li key={w}>{w}</li>)}</ul>
        </section>
      ) : null}

      <p className="text-[12.5px] text-ink-3">
        {tr("Costs and flight times are editorial estimates from Paris. Weather, rates, visas, places and photos are live.", "Coûts et temps de vol sont des estimations depuis Paris. Météo, taux, visas, adresses et photos sont en direct.")}
      </p>
    </div>
  );
}

function ListCard({ icon, title, items }: { icon: IconName; title: string; items: string[] }) {
  return (
    <div className="card p-5">
      <p className="mb-3 flex items-center gap-2 font-semibold"><Icon name={icon} className="text-sage-600" /> {title}</p>
      <ul className="space-y-1.5 text-[14px] text-ink-2">
        {items.map((x) => (
          <li key={x} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-sage-500" />{x}</li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
interface ClimateMonth { month: number; high: number | null; low: number | null; rainMm: number; rainDays: number; sunHours: number | null; sea?: number | null }

function Weather({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const beachy = (d.vibes.beach ?? 0) >= 3;
  const { data, loading, error } = useFetch<{ months: ClimateMonth[]; period: string }>(`/api/climate?lat=${d.lat}&lon=${d.lon}${beachy ? "&sea=1" : ""}`);
  const fc = useFetch<{ daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[] } }>(`/api/forecast?lat=${d.lat}&lon=${d.lon}`);
  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : null;
  const [sel, setSel] = useState<number>(tripMonth ?? d.bestMonths[0] ?? 7);
  if (loading) return <Skeleton className="h-[320px]" />;
  if (error || !data) return <Empty icon="cloud" title={tr("Weather is taking a nap", "La météo fait la sieste")} body={tr("Couldn't reach Open-Meteo. Try again in a minute.", "Open-Meteo ne répond pas. Réessayez dans une minute.")} />;
  const max = Math.max(...data.months.map((m) => m.high ?? 0), 30);
  const rainMax = Math.max(...data.months.map((m) => m.rainMm), 100);
  const m = data.months[sel - 1];
  const rating = monthRating(d, sel);
  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-semibold">{tr("A typical year", "Une année type")}</p>
          <p className="text-[12px] text-ink-3">Open-Meteo · {data.period}</p>
        </div>
        <div className="grid grid-cols-12 items-end gap-1 md:gap-2" role="list">
          {data.months.map((x) => {
            const r = monthRating(d, x.month);
            return (
              <button key={x.month} role="listitem" onClick={() => setSel(x.month)} className={cx("group flex flex-col items-center gap-1 rounded-lg py-2 transition-colors", sel === x.month ? "bg-sage-50 ring-1 ring-sage-300" : "hover:bg-linen")}>
                <span className="num text-[12px] font-semibold">{x.high != null ? Math.round(x.high) : "–"}°</span>
                <span className="relative flex h-[120px] w-full items-end justify-center gap-0.5">
                  <span className="w-[38%] rounded-t-sm bg-clay-300 transition-[height] duration-500" style={{ height: `${((x.high ?? 0) / max) * 100}%` }} />
                  <span className="w-[38%] rounded-t-sm bg-sage-300/80 transition-[height] duration-500" style={{ height: `${(x.rainMm / rainMax) * 100}%` }} />
                </span>
                <span className={cx("h-1 w-4 rounded-full", r === "great" ? "bg-sage-600" : r === "fine" ? "bg-sage-200" : "bg-sand")} />
                <span className="text-[11.5px] text-ink-3 capitalize">{MONTHS[lang][x.month - 1]}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-4 text-[11.5px] text-ink-3">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-clay-300" /> {tr("Daytime high", "Max. en journée")}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sage-300" /> {tr("Rain", "Pluie")}</span>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <div className="card p-5">
          <p className="mb-1 font-semibold capitalize">{MONTHS_LONG[lang][sel - 1]}</p>
          <p className={cx("mb-4 text-[13.5px]", rating === "great" ? "text-sage-700" : rating === "fine" ? "text-ink-2" : "text-clay-600")}>
            {rating === "great" ? tr("One of the best months to go.", "L'un des meilleurs mois pour y aller.") : rating === "fine" ? tr("A good month, with some compromises.", "Un bon mois, avec quelques compromis.") : tr("Off-season: expect rain, heat or closures, and lower prices.", "Hors saison : pluie, chaleur ou fermetures possibles, et prix plus bas.")}
          </p>
          <dl className="grid grid-cols-2 gap-3 text-[13.5px]">
            <Stat label={tr("High / low", "Max / min")} value={`${m.high ?? "–"}° / ${m.low ?? "–"}°`} />
            <Stat label={tr("Rainy days", "Jours de pluie")} value={String(m.rainDays)} />
            <Stat label={tr("Rain", "Pluie")} value={`${m.rainMm} mm`} />
            <Stat label={tr("Sunshine", "Soleil")} value={m.sunHours != null ? `${m.sunHours} h/${tr("day", "j")}` : "–"} />
            {m.sea != null && <Stat label={tr("Sea", "Mer")} value={`${m.sea}°`} />}
          </dl>
        </div>
        <div className="card p-5">
          <p className="mb-4 font-semibold">{tr("Right now", "En ce moment")}</p>
          {fc.data ? (
            <div className="grid grid-cols-7 gap-1 text-center">
              {fc.data.daily.time.map((t, i) => (
                <div key={t} className="rounded-lg bg-ivory py-2">
                  <p className="text-[11.5px] text-ink-3 capitalize">{new Date(t + "T12:00").toLocaleDateString(lang, { weekday: "short" })}</p>
                  <p className="num mt-1 text-[13px] font-semibold">{Math.round(fc.data!.daily.temperature_2m_max[i])}°</p>
                  <p className="num text-[12px] text-ink-3">{Math.round(fc.data!.daily.temperature_2m_min[i])}°</p>
                </div>
              ))}
            </div>
          ) : (
            <Skeleton className="h-16" />
          )}
        </div>
      </div>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11.5px] text-ink-3">{label}</dt>
      <dd className="num font-semibold">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function Budget({ d }: { d: Destination }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const [nights, setNights] = useState(s.trip.nights);
  const [level, setLevel] = useState<Level>(s.trip.level);
  const flights = 2 * flightPerPerson(d, level);
  const stay = nights * d.dailyCost[level];
  const total = flights + stay;
  const pct = Math.min(1.4, total / s.trip.budget);
  const ok = total <= s.trip.budget;
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
      <div className="card space-y-6 p-5">
        <Range label={tr("Nights", "Nuits")} min={3} max={28} value={nights} onChange={setNights} format={(v) => String(v)} />
        <div>
          <p className="label">{tr("Style", "Style")}</p>
          <Segmented full label="Level" value={level} onChange={setLevel} options={(["budget", "mid", "luxury"] as const).map((l) => ({ value: l, label: LEVEL_LABEL[l][lang] }))} />
        </div>
        <p className="text-[13px] text-ink-3">
          {tr(`Ideal stay here: ${d.idealNights[0]} to ${d.idealNights[1]} nights.`, `Durée idéale ici : ${d.idealNights[0]} à ${d.idealNights[1]} nuits.`)}
        </p>
      </div>
      <div className="card p-5">
        <p className="text-[13px] text-ink-3">{tr("Estimated total for two", "Total estimé à deux")}</p>
        <p className="display num mt-1 text-[40px] leading-none">{fmtMoney(Math.round(total / 50) * 50, lang)}</p>
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-sand">
          <div className={cx("h-full rounded-full transition-[width] duration-500", ok ? "bg-sage-600" : "bg-clay-500")} style={{ width: `${Math.min(100, pct * 100)}%` }} />
        </div>
        <p className={cx("mt-2 text-[13px] font-medium", ok ? "text-sage-700" : "text-clay-600")}>
          {ok
            ? tr(`${fmtMoney(s.trip.budget - total, lang)} left in your budget`, `Il reste ${fmtMoney(s.trip.budget - total, lang)} dans votre budget`)
            : tr(`${fmtMoney(total - s.trip.budget, lang)} over your budget`, `${fmtMoney(total - s.trip.budget, lang)} au-dessus de votre budget`)}
        </p>
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[14px]">
          <Row label={tr("Return flights × 2", "Vols aller-retour × 2")} value={fmtMoney(flights, lang)} />
          <Row label={tr(`Stay, food and fun × ${nights} nights`, `Séjour, repas et sorties × ${nights} nuits`)} value={fmtMoney(stay, lang)} />
          <Row label={tr("Per day for two", "Par jour à deux")} value={fmtMoney(d.dailyCost[level], lang)} muted />
        </dl>
      </div>
    </div>
  );
}
function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cx("flex justify-between gap-4", muted && "text-ink-3")}>
      <dt>{label}</dt>
      <dd className="num font-semibold">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
const KIND_ICON: Record<ListingKind, IconName> = { see: "camera", do: "ticket", eat: "fork", drink: "sparkle", buy: "gift", sleep: "bed" };
const KIND_TO_ITEM: Record<ListingKind, ItemKind> = { see: "activity", do: "activity", eat: "food", drink: "food", buy: "other", sleep: "stay" };

function Places({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s, update, me, toast } = useStore();
  const { data, loading, error } = useFetch<{ listings: Listing[]; pages: { title: string; url: string }[] }>(`/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`);
  const [kind, setKind] = useState<ListingKind>("see");
  const [sel, setSel] = useState<string | null>(null);
  const counts = useMemo(() => Object.fromEntries(LISTING_KINDS.map((k) => [k, data?.listings.filter((l) => l.kind === k).length ?? 0])), [data]);
  const list = data?.listings.filter((l) => l.kind === kind) ?? [];
  const points: MapPoint[] = list.filter((l) => l.lat != null).map((l, i) => ({ id: l.name + i, lat: l.lat!, lon: l.lon!, label: l.name, tone: "clay" }));
  const saved = new Set(s.items.filter((i) => i.destId === d.id).map((i) => i.title));

  const save = (l: Listing) => {
    if (!me) return;
    update(
      (p) => ({
        ...p,
        items: [
          ...p.items,
          { id: uid(), kind: KIND_TO_ITEM[l.kind], title: l.name, status: "idea", destId: d.id, link: l.url, address: l.address, lat: l.lat, lon: l.lon, notes: l.description, likes: [me.id], createdBy: me.id, updatedAt: new Date().toISOString() },
        ],
      }),
      { en: `saved ${l.name} to the board`, fr: `a ajouté ${l.name} au tableau` },
    );
    toast({ text: tr(`${l.name} saved to the trip board`, `${l.name} ajouté au tableau`), tone: "success" });
  };

  if (loading) return <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>;
  if (error || !data) return <Empty icon="pin" title={tr("No guide listings yet", "Pas encore d'adresses")} body={tr("Wikivoyage didn't answer. Try again shortly.", "Wikivoyage ne répond pas. Réessayez bientôt.")} />;
  const label: Record<ListingKind, string> = { see: tr("See", "Voir"), do: tr("Do", "Faire"), eat: tr("Eat", "Manger"), drink: tr("Drink", "Boire"), buy: tr("Shop", "Shopping"), sleep: tr("Sleep", "Dormir") };
  return (
    <div>
      <div className="scroll-x mb-5 flex gap-2">
        {LISTING_KINDS.map((k) => (
          <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)} disabled={!counts[k]}>
            <Icon name={KIND_ICON[k]} size={15} /> {label[k]} <span className="num opacity-60">{counts[k]}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <ul className="space-y-3">
          {!list.length && <Empty icon={KIND_ICON[kind]} title={tr("Nothing listed here", "Rien dans cette catégorie")} />}
          {list.map((l, i) => (
            <li key={l.name + i} className={cx("card p-4 transition-shadow", sel === l.name + i && "ring-2 ring-clay-300")} onMouseEnter={() => setSel(l.name + i)}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{l.name}</p>
                  {l.description && <p className="mt-1 line-clamp-3 text-[13.5px] text-ink-2">{l.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-3">
                    {l.price && <span>{l.price}</span>}
                    {l.hours && <span>{l.hours}</span>}
                    {l.address && <span>{l.address}</span>}
                    {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="font-medium text-sage-700 underline">{tr("Website", "Site web")}</a>}
                    <span className="opacity-70">{l.page}</span>
                  </div>
                </div>
                <Tip text={saved.has(l.name) ? tr("On the board", "Sur le tableau") : tr("Save to the trip board", "Ajouter au tableau")}>
                  <button className={cx("icon-btn shrink-0", saved.has(l.name) && "text-sage-600")} onClick={() => !saved.has(l.name) && save(l)} aria-label={tr("Save to board", "Ajouter au tableau")}>
                    <Icon name={saved.has(l.name) ? "check" : "plus"} />
                  </button>
                </Tip>
              </div>
            </li>
          ))}
        </ul>
        {points.length > 0 && <MapView points={points} className="h-[420px] lg:sticky lg:top-32" selected={sel} onSelect={setSel} />}
      </div>
      <p className="mt-6 text-[12.5px] text-ink-3">
        {tr("Live from Wikivoyage (CC BY-SA): ", "En direct de Wikivoyage (CC BY-SA) : ")}
        {data.pages.map((p, i) => (
          <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="underline">{p.title}{i < data.pages.length - 1 ? ", " : ""}</a>
        ))}
        {lang === "fr" && tr("", " · fiches en anglais")}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function Practical({ d }: { d: Destination }) {
  const { tr } = useT();
  const page = d.country.includes("(") ? d.guidePages[0] : d.country === "Türkiye" ? "Turkey" : d.country;
  const { data, loading, error } = useFetch<{ intro: string; sections: Record<string, string>; url: string }>(`/api/guide?pages=${encodeURIComponent(page)}&practical=1`);
  if (loading) return <Skeleton className="h-60" />;
  if (error || !data) return <Empty icon="info" title={tr("Practical info unavailable", "Infos pratiques indisponibles")} />;
  const NAMES: Record<string, string> = { Understand: tr("Understand", "Comprendre"), "Get in": tr("Getting there", "Y aller"), "Get around": tr("Getting around", "Se déplacer"), Talk: tr("Language", "Langue"), "Stay safe": tr("Safety", "Sécurité"), "Stay healthy": tr("Health", "Santé"), Respect: tr("Customs", "Usages"), Connect: tr("Phone and internet", "Téléphone et internet"), Climate: tr("Climate", "Climat") };
  return (
    <div className="card px-5">
      {Object.entries(data.sections).filter(([, text]) => text).map(([name, text], i) => ({ name, text, i })).map((s) => (
        <Accordion key={s.name} title={NAMES[s.name] ?? s.name} defaultOpen={s.i === 0}>
          <p className="text-[14px] leading-relaxed whitespace-pre-line text-ink-2">{s.text.slice(0, 2400)}{s.text.length > 2400 ? "…" : ""}</p>
        </Accordion>
      ))}
      <p className="py-4 text-[12.5px] text-ink-3">
        <a href={data.url} target="_blank" rel="noreferrer" className="underline">Wikivoyage · {page}</a> (CC BY-SA)
      </p>
    </div>
  );
}

function Similar({ d }: { d: Destination }) {
  const { tr } = useT();
  const [mode, setMode] = useState<LikeBut>("any");
  const list = similar(d, mode, 6);
  return (
    <div>
      <div className="mb-5">
        <Segmented
          label={tr("Like this, but", "Comme ça, mais")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "any", label: tr("Like this", "Dans le même esprit") },
            { value: "cheaper", label: tr("Cheaper", "Moins cher") },
            { value: "closer", label: tr("Closer", "Plus près") },
            { value: "quieter", label: tr("Quieter", "Plus calme") },
          ]}
        />
      </div>
      {list.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(({ o }) => <DestinationCard key={o.id} d={o} />)}
        </div>
      ) : (
        <Empty title={tr("Nothing fits that twist", "Rien ne correspond")} />
      )}
    </div>
  );
}

/** What it's like there today: weather, local time, the week ahead, and more photos. */
function LiveNow({ d, gallery }: { d: Destination; gallery: { src: string; thumb: string; credit: string; link: string; alt: string }[] }) {
  const { tr, lang } = useT();
  const fc = useForecast(d);
  const now = useNow();
  const c = fc.data?.current;
  const w = wmo(c?.weather_code);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <LiveDot label={tr("Right now", "En ce moment")} />
            {c ? (
              <p className="mt-2 flex items-center gap-3">
                <Icon name={w.icon} size={30} className={w.icon === "sun" ? "text-ochre" : "text-ink-3"} />
                <span className="display num text-[44px] leading-none"><PopNumber value={`${Math.round(c.temperature_2m)}°`} /></span>
                <span className="text-[14px] text-ink-2">{lang === "fr" ? w.fr : w.en}</span>
              </p>
            ) : (
              <p className="shimmer-text mt-3 text-[15px] font-medium">{tr("Fetching today's weather…", "Météo du jour en cours…")}</p>
            )}
          </div>
          {fc.data && (
            <div className="text-right">
              <p className="text-[12px] text-ink-3">{tr("Local time", "Heure locale")}</p>
              <p className="display num text-[26px] leading-tight">{localTime(fc.data.utc_offset_seconds, now, lang)}</p>
            </div>
          )}
        </div>
        <WeekStrip d={d} className="mt-4 border-t border-line pt-3" />
        <p className="mt-2 text-[12px] text-ink-3">{tr("Today's forecast from Open-Meteo. For July itself, see the Weather tab.", "Prévisions du jour par Open-Meteo. Pour juillet, voir l'onglet Météo.")}</p>
      </div>
      <div className="grid grid-cols-3 grid-rows-2 gap-2">
        {(gallery.length ? gallery.slice(1, 7) : Array.from({ length: 6 }, () => null)).map((g, i) =>
          g ? (
            <button key={g.src} onClick={() => setOpen(i + 1)} className="group relative overflow-hidden rounded-[var(--radius-md)]" aria-label={g.alt}>
              <Photo src={g.thumb} alt={g.alt} className="h-full min-h-[90px] w-full transition-transform duration-500 group-hover:scale-105" />
            </button>
          ) : (
            <Skeleton key={i} className="min-h-[90px] rounded-[var(--radius-md)]" />
          ),
        )}
      </div>
      <Modal open={open != null} onClose={() => setOpen(null)} size="lg" bare>
        {open != null && gallery[open] && (
          <figure className="overflow-hidden rounded-[var(--radius-xl)] bg-ink">
            <Photo src={gallery[open].src} alt={gallery[open].alt} credit={gallery[open].credit} creditLink={gallery[open].link} className="aspect-[3/2] w-full" />
            <figcaption className="p-4 text-[13px] text-ivory/80">{gallery[open].alt}</figcaption>
          </figure>
        )}
      </Modal>
    </section>
  );
}

/** Drop this place onto the Planner's honeymoon board as an idea card. */
function ToPlanner({ d }: { d: Destination }) {
  const { s, toast } = useStore();
  const { tr, lang } = useT();
  const { addCard } = usePlanner();
  const b = s.boards.find((x) => x.id === HONEYMOON_BOARD_ID && !x.deleted);
  const on = b?.cards.some((c) => c.destId === d.id && !c.deleted);
  if (!b) return null;
  const first = liveLists(b)[0];
  return (
    <button
      className="btn btn-ghost mt-1 w-full"
      disabled={on}
      onClick={() => {
        addCard(b.id, first.id, dname(d, lang), { destId: d.id, link: `/destinations/${d.id}` });
        toast({ text: tr("Added to the Planner", "Ajouté au planner"), tone: "success", action: { label: tr("Open", "Ouvrir"), run: () => (window.location.href = "/board") } });
      }}
    >
      <IconSwap on={!!on} a="board" b="check" size={16} />
      <SwapText>{on ? tr("On the Planner", "Dans le planner") : tr("Add to the Planner", "Ajouter au planner")}</SwapText>
    </button>
  );
}
