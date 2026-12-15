"use client";

import { useMemo, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { useFetch } from "@/lib/useFetch";
import type { Listing } from "@/lib/wikivoyage";
import type { DaySlot } from "@/lib/model";
import { ideasFor } from "@/data/ideas";
import { Icon, type IconName } from "@/components/Icon";
import { MapView, type MapPoint } from "@/components/MapView";
import { Photo, Range, cx } from "@/components/ui";
import { commonsThumb, distKm, guideUrl } from "./decide";
import { useAddToPlanner } from "./sections";

type SlotKey = keyof DaySlot;
const SLOTS: { k: SlotKey; icon: IconName; en: string; fr: string }[] = [
  { k: "am", icon: "sun", en: "Morning", fr: "Matin" },
  { k: "pm", icon: "camera", en: "Afternoon", fr: "Après-midi" },
  { k: "eve", icon: "fork", en: "Evening", fr: "Soir" },
];

/**
 * The trip day by day. It starts from a suggestion built from the guide (a rest day every third day),
 * and every slot can be swapped for any place from the guide. Edits are shared between the two phones.
 * Picking a day shows its stops on the map with the distance between them.
 */
export function DayPlanner({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s, update } = useStore();
  const plan = useAddToPlanner();
  const guide = useFetch<{ listings: Listing[] }>(guideUrl(d));
  const listings = useMemo(() => guide.data?.listings ?? [], [guide.data]);
  const byName = useMemo(() => new Map(listings.map((l) => [l.name, l])), [listings]);
  const saved = s.itin?.[d.id];
  const defNights = Math.min(Math.max(s.trip.nights, d.idealNights[0]), Math.max(d.idealNights[1], 4));
  const [nightsLocal, setNightsLocal] = useState(saved?.nights ?? defNights);
  const nights = saved?.nights ?? nightsLocal;

  const suggestion = useMemo(() => suggest(d, listings, nights, lang), [d, listings, nights, lang]);
  const days: DaySlot[] = useMemo(() => Array.from({ length: nights + 1 }, (_, i) => ({ ...suggestion[i], ...(saved?.days[i] ?? {}) })), [suggestion, saved, nights]);
  const [day, setDay] = useState(1);
  const [slot, setSlot] = useState<SlotKey | null>(null);
  const [q, setQ] = useState("");
  const [sent, setSent] = useState(false);

  const write = (next: DaySlot[], n = nights) =>
    update((p) => ({ ...p, itin: { ...(p.itin ?? {}), [d.id]: { nights: n, days: next, updatedAt: new Date().toISOString() } } }), { en: `planned the days in ${d.name}`, fr: `a planifié les journées à ${d.name}` });
  const setValue = (i: number, k: SlotKey, v: string) => {
    const next = days.map((x, j) => (j === i ? { ...x, [k]: v } : x));
    write(next);
    setSlot(null);
    setQ("");
  };
  const setNights = (n: number) => {
    if (saved) write(Array.from({ length: n + 1 }, (_, i) => saved.days[i] ?? {}), n);
    else setNightsLocal(n);
    setDay((x) => Math.min(x, n));
  };
  const reset = () => update((p) => {
    const it = { ...(p.itin ?? {}) };
    delete it[d.id];
    return { ...p, itin: it };
  });

  const isRest = (i: number) => i > 0 && i < nights && i % 3 === 0;
  const label = (i: number) => (i === 0 ? tr("Arrive", "Arrivée") : i === nights ? tr("Fly home", "Retour") : isRest(i) ? tr("Slow day", "Journée calme") : (days[i].am ?? tr("Explore", "Explorer")));

  // the picked day on the map
  const stops = SLOTS.map((x) => days[day]?.[x.k]).map((v) => (v ? byName.get(v) : undefined)).filter((l): l is Listing => !!l && l.lat != null);
  const points: MapPoint[] = stops.map((l, i) => ({ id: l.name, lat: l.lat!, lon: l.lon!, label: l.name, number: i + 1, tone: "clay" }));
  const km = stops.slice(1).reduce((a, l, i) => a + distKm(stops[i].lat!, stops[i].lon!, l.lat!, l.lon!), 0);

  // picker options for the open slot
  const options = useMemo(() => {
    if (!slot) return [];
    const kinds: Listing["kind"][] = slot === "eve" ? ["eat", "drink", "do"] : ["see", "do"];
    const t = q.trim().toLowerCase();
    return listings
      .filter((l) => kinds.includes(l.kind) && (!t || l.name.toLowerCase().includes(t) || l.description.toLowerCase().includes(t)))
      .sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1))
      .slice(0, 24);
  }, [slot, q, listings]);
  const quick = slot === "eve"
    ? [tr("Sunset drinks", "Apéro au coucher du soleil"), tr("Dinner at the hotel", "Dîner à l'hôtel"), tr("Room service, early night", "Room service, au lit tôt")]
    : [tr("Pool and books", "Piscine et lecture"), tr("Spa for two", "Spa à deux"), tr("Sleep in", "Grasse matinée"), tr("Beach", "Plage"), tr("Wander, no plan", "Flâner sans plan")];

  return (
    <div>
      <div className="mb-5 grid gap-4 md:grid-cols-[320px_1fr] md:items-end">
        <Range value={nights} onChange={setNights} min={Math.max(2, d.idealNights[0] - 2)} max={Math.max(14, d.idealNights[1])} label={tr("Nights there", "Nuits sur place")} format={(n) => tr(`${n} nights`, `${n} nuits`)} />
        <div className="flex flex-wrap items-center gap-3 text-[13px] text-ink-3">
          <span>{tr(`Guides suggest ${d.idealNights[0]}–${d.idealNights[1]} nights. Tap any slot to change it.`, `Les guides conseillent ${d.idealNights[0]} à ${d.idealNights[1]} nuits. Touchez un créneau pour le changer.`)}</span>
          {saved && <button onClick={reset} className="font-semibold text-clay-600 hover:underline">{tr("Back to the suggestion", "Revenir à la suggestion")}</button>}
        </div>
      </div>

      <div className="scroll-x -mx-4 flex snap-x gap-3 px-4 pb-2 md:mx-0 md:px-0">
        {days.map((x, i) => (
          <div
            key={i}
            onClick={() => setDay(i)}
            className={cx(
              "w-[250px] shrink-0 cursor-pointer snap-start rounded-[18px] p-3.5 transition-shadow",
              isRest(i) ? "bg-ochre-50" : i === 0 || i === nights ? "bg-ink text-ivory" : "bg-white shadow-[var(--shadow-1)]",
              day === i && "ring-2 ring-clay-500",
            )}
          >
            <p className="num text-[11.5px] font-semibold tracking-wide uppercase opacity-60">{tr(`Day ${i + 1}`, `Jour ${i + 1}`)}</p>
            <p className="display mt-0.5 line-clamp-1 text-[18px] leading-tight">{label(i)}</p>
            <ul className="mt-2.5 space-y-1.5">
              {SLOTS.map((sl) => {
                const v = x[sl.k];
                const l = v ? byName.get(v) : undefined;
                const open = slot === sl.k && day === i;
                return (
                  <li key={sl.k}>
                    <button
                      onClick={(e) => { e.stopPropagation(); setDay(i); setSlot(open ? null : sl.k); }}
                      className={cx("flex w-full items-center gap-2 rounded-[10px] p-1.5 text-left text-[12.5px] transition-colors", open ? "bg-clay-100 text-ink" : i === 0 || i === nights ? "hover:bg-white/10" : "hover:bg-linen")}
                    >
                      {l?.image ? (
                        <Photo src={commonsThumb(l.image, 330)} alt="" className="size-9 shrink-0 rounded-[8px]" />
                      ) : (
                        <span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-black/5"><Icon name={sl.icon} size={15} className="opacity-60" /></span>
                      )}
                      <span className="min-w-0">
                        <span className="block text-[10.5px] uppercase opacity-55">{lang === "fr" ? sl.fr : sl.en}</span>
                        <span className="line-clamp-1 font-medium">{v ?? "—"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {slot && (
        <div className="mt-4 rounded-[18px] border border-line bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p className="text-[14px] font-semibold">{tr(`Day ${day + 1}`, `Jour ${day + 1}`)} · {lang === "fr" ? SLOTS.find((x) => x.k === slot)!.fr : SLOTS.find((x) => x.k === slot)!.en}</p>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search the guide…", "Chercher dans le guide…")} className="field !h-9 max-w-[260px] flex-1 text-[13.5px]" />
            <button onClick={() => setSlot(null)} className="icon-btn ml-auto" aria-label={tr("Close", "Fermer")}><Icon name="close" size={16} /></button>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {quick.map((x) => (
              <button key={x} onClick={() => setValue(day, slot, x)} className="chip !h-8 !text-[12.5px]">{x}</button>
            ))}
          </div>
          <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
            {options.map((l) => (
              <button key={l.name} onClick={() => setValue(day, slot, l.name)} className="flex items-center gap-2.5 rounded-[12px] border border-line p-2 text-left hover:border-clay-300 hover:bg-clay-50/50">
                {l.image ? <Photo src={commonsThumb(l.image, 330)} alt="" className="size-12 shrink-0 rounded-[8px]" /> : <span className="grid size-12 shrink-0 place-items-center rounded-[8px] bg-linen"><Icon name={l.kind === "eat" ? "fork" : l.kind === "drink" ? "sparkle" : l.kind === "do" ? "ticket" : "camera"} size={16} className="text-ink-3" /></span>}
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[12.5px] leading-snug font-semibold">{l.name}</span>
                  {l.price && <span className="line-clamp-1 text-[11px] text-ink-3">{l.price}</span>}
                </span>
              </button>
            ))}
            {!options.length && <p className="col-span-full text-[13px] text-ink-3">{guide.loading ? tr("Loading the guide…", "Chargement du guide…") : tr("Nothing found.", "Rien trouvé.")}</p>}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="overflow-hidden rounded-[18px] border border-line">
          {points.length ? (
            <MapView points={points} route className="h-[300px] w-full" />
          ) : (
            <div className="grid h-[300px] place-items-center bg-linen/60 p-6 text-center text-[13px] text-ink-3">{tr("Pick places from the guide and this day's route shows here.", "Choisissez des lieux du guide : l'itinéraire du jour s'affiche ici.")}</div>
          )}
        </div>
        <div className="flex flex-col gap-3 rounded-[18px] bg-linen/70 p-4">
          <p className="display text-[22px] leading-tight">{tr(`Day ${day + 1}`, `Jour ${day + 1}`)} · {label(day)}</p>
          {stops.length > 1 ? (
            <p className="text-[13.5px]">
              <b className="num">{km.toFixed(km < 10 ? 1 : 0)} km</b> {tr("between stops, as the crow flies", "entre les étapes, à vol d'oiseau")}
              <span className="block text-ink-3">{km > 60 ? tr("That's a long day: consider splitting it.", "Journée longue : pensez à la couper.") : tr("Easy to do by car or taxi.", "Facile en voiture ou en taxi.")}</span>
            </p>
          ) : (
            <p className="text-[13px] text-ink-3">{tr("No travel needed between stops.", "Pas de trajet entre les étapes.")}</p>
          )}
          {plan.ready && (
            <button
              className="btn btn-secondary btn-sm mt-auto"
              disabled={sent}
              onClick={() => {
                days.forEach((x, i) => plan.add(`${tr(`Day ${i + 1}`, `Jour ${i + 1}`)} · ${[x.am, x.pm, x.eve].filter(Boolean).join(" · ")}`, { destId: d.id }, true));
                setSent(true);
              }}
            >
              <Icon name={sent ? "check" : "board"} size={15} /> {sent ? tr("Sent to the Planner", "Envoyé au planner") : tr("Send all days to the Planner", "Envoyer les jours au planner")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** First draft of the days: arrival, a rest day every third day, sights by day, the best food at night. */
function suggest(d: Destination, listings: Listing[], nights: number, lang: "en" | "fr"): DaySlot[] {
  const t = (en: string, fr: string) => (lang === "fr" ? fr : en);
  const ideas = ideasFor(d, lang, 12);
  const pic = (l: Listing) => (l.image ? 0 : 1);
  const must = d.highlights?.length ? [...d.highlights] : listings.filter((l) => l.kind === "see").sort((a, b) => pic(a) - pic(b)).map((l) => l.name).slice(0, 10);
  const act = d.activities?.length ? [...d.activities] : [...listings.filter((l) => l.kind === "do").sort((a, b) => pic(a) - pic(b)).map((l) => l.name).slice(0, 8), ...ideas.filter((i) => !i.food).map((i) => i.title)];
  const food = [...listings.filter((l) => l.kind === "eat" && l.tier !== "budget").map((l) => l.name).slice(0, 8), ...(d.foods ?? []), ...ideas.filter((i) => i.food).map((i) => i.title)];
  const out: DaySlot[] = [];
  for (let i = 0; i <= nights; i++) {
    if (i === 0) out.push({ am: t("Fly from Paris", "Vol depuis Paris"), pm: t("Check in, swim, nap", "Check-in, baignade, sieste"), eve: food.shift() ?? t("A slow first dinner", "Un premier dîner tranquille") });
    else if (i === nights) out.push({ am: t("Last swim or coffee", "Dernière baignade ou dernier café"), pm: t("Transfer and flight", "Transfert et vol"), eve: t("Home, married", "À la maison, mariés") });
    else if (i % 3 === 0) out.push({ am: t("Sleep in", "Grasse matinée"), pm: d.vibes.wellness ? t("Spa for two", "Spa à deux") : t("Pool and books", "Piscine et lecture"), eve: food.shift() ?? t("Dinner with a view", "Dîner avec vue") });
    else out.push({ am: must.shift() ?? act.shift() ?? t("Wander", "Flâner"), pm: act.shift() ?? must.shift() ?? t("Free afternoon", "Après-midi libre"), eve: food.shift() ?? t("Sunset drinks", "Apéro au coucher du soleil") });
  }
  return out;
}
