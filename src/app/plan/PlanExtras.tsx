"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { fmtDate, fmtMoney, useT } from "@/lib/i18n";
import { EU } from "@/lib/countries";
import { estimateTotal, dname } from "@/lib/logic";
import { ITEM_KINDS, uid, type Localized, type PackItem, type PlanItem } from "@/lib/model";
import { Icon } from "@/components/Icon";
import { Checkbox, Empty, Range, Ring, Segmented, cx } from "@/components/ui";
import { MapView, type MapPoint } from "@/components/MapView";
import { KIND_META } from "@/components/PlanItem";
import { useTripTasks } from "@/lib/tasks";

function tripDays(start: string | null, nights: number) {
  if (!start) return [];
  const d0 = new Date(start + "T12:00:00");
  return Array.from({ length: nights + 1 }, (_, i) => new Date(d0.getTime() + i * 86400000).toISOString().slice(0, 10));
}

/** Nights of the trip: a single built trip they locked brings its own. */
export function planNights(destIds: string[], fallback: number) {
  const d = destIds.length === 1 ? BY_ID[destIds[0]] : undefined;
  return d?.trip?.nights || fallback;
}

/** Each place they sleep in, in order: the stops of a built trip, or the catalogue places. */
function legsOf(chosen: Destination[], lang: "en" | "fr") {
  return chosen.flatMap((d) =>
    d.trip
      ? d.trip.stops.map((st, i) => ({ id: `${d.id}:${i}`, label: st.snap.name[lang], lat: st.snap.lat, lon: st.snap.lon, nights: st.nights }))
      : [{ id: d.id, label: dname(d, lang), lat: d.lat, lon: d.lon, nights: 0 }],
  );
}

/* ------------------------------------------------------------------ */
export function Itinerary({ onOpen }: { onOpen: (i: PlanItem) => void }) {
  const { s, update } = useStore();
  const { tr, L, lang } = useT();
  const days = tripDays(s.trip.start, planNights(s.choice.destIds, s.trip.nights));
  // which stop each night is spent in, when the stops carry nights
  const legs = legsOf(s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean), lang);
  const where: string[] = legs.every((l) => l.nights) ? legs.flatMap((l) => Array(l.nights).fill(l.label)) : [];
  const unscheduled = s.items.filter((i) => !i.date || (days.length && !days.includes(i.date) && i.kind !== "stay"));
  if (!days.length) return <Empty icon="calendar" title={tr("Set a start date first", "Indiquez d'abord une date de départ")} action={<Link className="btn btn-primary" href="/account#trip">{tr("Set dates", "Choisir les dates")}</Link>} />;
  const stayOn = (day: string) => s.items.find((i) => i.kind === "stay" && i.date && i.date <= day && (i.endDate ? day < i.endDate : day === i.date) && i.status !== "idea");
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <ol className="relative space-y-3 before:absolute before:top-3 before:bottom-3 before:left-[19px] before:w-px before:bg-line">
        {days.map((day, n) => {
          const list = s.items.filter((i) => i.date === day).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
          const stay = stayOn(day);
          return (
            <li key={day} className="relative flex gap-4">
              <span className={cx("num relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14.5px] font-bold", list.length ? "bg-ink text-ivory" : "bg-white text-ink-3 shadow-[var(--shadow-1)]")}>{n + 1}</span>
              <div className="card min-w-0 flex-1 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold capitalize">{fmtDate(day, lang, { weekday: "long", day: "numeric", month: "long" })}</p>
                  <span className="flex flex-wrap gap-1.5">
                    {where[n] && <span className="badge"><Icon name="pin" size={14} /> {where[n]}{n > 0 && where[n - 1] && where[n - 1] !== where[n] ? ` · ${tr("travel day", "jour de trajet")}` : ""}</span>}
                    {stay && <span className="badge badge-sage"><Icon name="bed" size={14} /> {stay.title}</span>}
                  </span>
                </div>
                {list.length ? (
                  <ul className="mt-3 space-y-2">
                    {list.map((i) => (
                      <li key={i.id}>
                        <button onClick={() => onOpen(i)} className="flex w-full items-center gap-3 rounded-[var(--radius-sm)] bg-ivory px-3 py-2 text-left transition-colors hover:bg-linen">
                          <Icon name={KIND_META[i.kind].icon} size={16} className="text-ink-3" />
                          <span className="num w-12 text-[14px] text-ink-3">{i.time ?? ""}</span>
                          <span className="flex-1 text-[15.5px] font-medium">{i.title}</span>
                          <span className="text-[13px] text-ink-3">{L(KIND_META[i.kind])}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[14.5px] text-ink-3">{n === 0 ? tr("Departure day", "Jour du départ") : n === days.length - 1 ? tr("Flying home", "Retour") : tr("Free day. Lovely.", "Journée libre. Parfait.")}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <p className="mb-3 font-semibold">{tr("Not scheduled yet", "Pas encore planifié")}</p>
          {!unscheduled.length && <p className="text-[14.5px] text-ink-3">{tr("Everything has a day.", "Tout a sa journée.")}</p>}
          <ul className="space-y-2">
            {unscheduled.map((i) => (
              <li key={i.id} className="rounded-[var(--radius-sm)] bg-ivory p-2.5">
                <p className="text-[15px] font-medium">{i.title}</p>
                <select
                  className="field mt-2 h-9 text-[14.5px]"
                  value=""
                  onChange={(e) => update((p) => ({ ...p, items: p.items.map((x) => (x.id === i.id ? { ...x, date: e.target.value, updatedAt: new Date().toISOString() } : x)) }))}
                  aria-label={tr("Pick a day", "Choisir un jour")}
                >
                  <option value="">{tr("Pick a day…", "Choisir un jour…")}</option>
                  {days.map((d, n) => <option key={d} value={d}>{tr(`Day ${n + 1}`, `Jour ${n + 1}`)} · {fmtDate(d, lang, { weekday: "short", day: "numeric", month: "short" })}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Route({ onOpen }: { onOpen: (i: PlanItem) => void }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const [sel, setSel] = useState<string | null>(null);
  const chosen = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);
  const placed = s.items.filter((i) => i.lat != null && i.lon != null);
  const legs = useMemo(() => legsOf(chosen, lang), [chosen, lang]);
  const points: MapPoint[] = useMemo(
    () => [
      ...legs.map((l, n) => ({ id: l.id, lat: l.lat, lon: l.lon, label: l.label, tone: "ink" as const, number: n + 1 })),
      ...placed.map((i) => ({ id: i.id, lat: i.lat!, lon: i.lon!, label: i.title, tone: i.status === "booked" || i.status === "confirmed" ? ("sage" as const) : ("clay" as const) })),
    ],
    [legs, placed],
  );
  if (!points.length) return <Empty icon="map" title={tr("Nothing on the map yet", "Rien sur la carte pour l'instant")} body={tr("Lock a destination and save places from its guide: they appear here.", "Validez une destination et enregistrez des adresses depuis son guide : elles apparaîtront ici.")} />;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <MapView points={points} route={legs.length > 1} className="h-[62svh] min-h-[420px]" selected={sel} onSelect={(id) => { setSel(id); const it = s.items.find((x) => x.id === id); if (it) onOpen(it); }} />
      <div className="card max-h-[62svh] overflow-y-auto p-4">
        {chosen.map((d, n) => (
          <div key={d.id} className="mb-4">
            <p className="mb-2 flex items-center gap-2 font-semibold"><span className="num grid h-6 w-6 place-items-center rounded-full bg-ink text-[13.5px] text-ivory">{n + 1}</span>{dname(d, lang)}</p>
            {d.trip && <p className="mb-2 pl-8 text-[14.5px] text-ink-3">{d.trip.stops.map((st) => `${st.snap.name[lang]} · ${st.nights} ${tr("n.", "n.")}`).join(" → ")}</p>}
            <ul className="space-y-1 pl-8 text-[15px]">
              {s.items.filter((i) => i.destId === d.id).map((i) => (
                <li key={i.id}><button className="text-left hover:underline" onClick={() => onOpen(i)}>{i.title}</button></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Budget() {
  const { s, update } = useStore();
  const { tr, L, lang } = useT();
  const committed = s.items.filter((i) => ["chosen", "booked", "confirmed"].includes(i.status));
  const planned = committed.reduce((a, i) => a + (i.cost ?? 0), 0);
  const paid = s.items.reduce((a, i) => a + (i.paid ?? 0), 0);
  const ideas = s.items.filter((i) => ["idea", "shortlisted"].includes(i.status)).reduce((a, i) => a + (i.cost ?? 0), 0);
  const estimate = s.choice.destIds.length
    ? s.choice.destIds.filter((id) => BY_ID[id]).reduce((a, id) => a + estimateTotal(BY_ID[id], Math.round(s.trip.nights / s.choice.destIds.length), s.trip.level), 0)
    : null;
  const left = s.trip.budget - planned;
  const byKind = ITEM_KINDS.map((k) => ({ k, v: committed.filter((i) => i.kind === k).reduce((a, i) => a + (i.cost ?? 0), 0) })).filter((x) => x.v > 0);
  const max = Math.max(...byKind.map((x) => x.v), 1);
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
      <div className="card p-5">
        <div className="flex items-center gap-5">
          <Ring value={planned / s.trip.budget} size={96} stroke={8} tone={left < 0 ? "clay" : "sage"}>
            <span className="num text-[16px]">{Math.round((planned / s.trip.budget) * 100)}%</span>
          </Ring>
          <div>
            <p className="text-[14.5px] text-ink-3">{tr("Committed so far", "Engagé jusqu'ici")}</p>
            <p className="display num text-[34px] leading-none">{fmtMoney(planned, lang)}</p>
            <p className={cx("mt-1.5 text-[15px] font-medium", left < 0 ? "text-clay-600" : "text-sage-700")}>
              {left >= 0 ? tr(`${fmtMoney(left, lang)} left`, `Il reste ${fmtMoney(left, lang)}`) : tr(`${fmtMoney(-left, lang)} over`, `${fmtMoney(-left, lang)} de dépassement`)}
            </p>
          </div>
        </div>
        <dl className="mt-6 space-y-2 border-t border-line pt-4 text-[15.5px]">
          <div className="flex justify-between"><dt>{tr("Already paid", "Déjà payé")}</dt><dd className="num font-semibold">{fmtMoney(paid, lang)}</dd></div>
          <div className="flex justify-between"><dt>{tr("Still to pay", "Reste à payer")}</dt><dd className="num font-semibold">{fmtMoney(Math.max(0, planned - paid), lang)}</dd></div>
          <div className="flex justify-between text-ink-3"><dt>{tr("Ideas not chosen yet", "Idées pas encore choisies")}</dt><dd className="num">{fmtMoney(ideas, lang)}</dd></div>
          {estimate && <div className="flex justify-between text-ink-3"><dt>{tr("Typical total for this trip", "Total typique pour ce voyage")}</dt><dd className="num">≈ {fmtMoney(Math.round(estimate / 100) * 100, lang)}</dd></div>}
        </dl>
        <div className="mt-6">
          <Range label={tr("Our total budget", "Notre budget total")} min={2000} max={30000} step={500} value={s.trip.budget} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, budget: v } }))} format={(v) => fmtMoney(v, lang)} />
        </div>
      </div>
      <div className="card p-5">
        <p className="mb-4 font-semibold">{tr("Where it goes", "Où part l'argent")}</p>
        {!byKind.length ? (
          <p className="text-[15.5px] text-ink-3">{tr("Add costs to chosen or booked items on the board to see the split.", "Ajoutez des coûts aux éléments choisis ou réservés pour voir la répartition.")}</p>
        ) : (
          <ul className="space-y-3">
            {byKind.map(({ k, v }) => (
              <li key={k}>
                <div className="mb-1 flex justify-between text-[15px]"><span className="flex items-center gap-2"><Icon name={KIND_META[k].icon} size={17} className="text-ink-3" /> {L(KIND_META[k])}</span><span className="num font-semibold">{fmtMoney(v, lang)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-sage-500 transition-[width] duration-700" style={{ width: `${(v / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
        <Link href="/guides/budget" className="link-more mt-6 text-[15px]"><span>{tr("How to build a honeymoon budget", "Construire le budget")}</span><Icon name="arrowRight" size={17} /></Link>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */


export function Documents() {
  const { s, me, update } = useStore();
  const { tr, L, lang } = useT();
  const { tasks: sorted, isDone, done } = useTripTasks();
  const tasks = sorted;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="card px-5 py-2">
        <ul className="divide-y divide-line">
          {sorted.map((t) => {
            const dn = isDone(t);
            const late = !dn && t.due && t.due < today;
            const rec = s.tasks[t.id];
            return (
              <li key={t.id} className="flex items-start gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  {t.auto === true ? (
                    <p className="flex items-center gap-3 text-[16px] text-ink-3"><span className="grid h-5 w-5 place-items-center rounded-[6px] bg-sage-600 text-white"><Icon name="check" size={15} strokeWidth={3} /></span>{L(t.text)} <span className="badge badge-sage">{tr("auto-checked", "vérifié")}</span></p>
                  ) : (
                    <Checkbox strike checked={dn} onChange={(v) => update((p) => ({ ...p, tasks: { ...p.tasks, [t.id]: { done: v, by: me?.id ?? "", at: new Date().toISOString() } } }), v ? { en: `ticked “${t.text.en}”`, fr: `a coché « ${t.text.fr} »` } : undefined)}>
                      {L(t.text)}
                    </Checkbox>
                  )}
                  <div className="mt-1 flex flex-wrap gap-x-3 pl-8 text-[14px] text-ink-3">
                    {t.auto === false && <span className="font-medium text-clay-600">{tr("Needs attention", "À regarder")}</span>}
                    {t.why && <span>{L(t.why)}</span>}
                    {rec?.done && <span>{tr("by", "par")} {s.travellers.find((x) => x.id === rec.by)?.name} · {fmtDate(rec.at, lang, { day: "numeric", month: "short" })}</span>}
                    {t.link && <Link href={t.link} className="font-medium text-sage-700 underline">{tr("How", "Comment")}</Link>}
                  </div>
                </div>
                {t.due && !dn && <span className={cx("badge num shrink-0", late ? "badge-brick" : "badge-plain")}>{late ? tr("Late · ", "En retard · ") : tr("By ", "Avant le ")}{fmtDate(t.due, lang, { day: "numeric", month: "short" })}</span>}
              </li>
            );
          })}
        </ul>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card flex items-center gap-4 p-5">
          <Ring value={done / tasks.length} size={64} stroke={6}><span className="num text-[14.5px]">{done}/{tasks.length}</span></Ring>
          <p className="text-[15.5px] text-ink-2">{tr("Documents and to-dos, generated from your passports, destination and dates.", "Documents et tâches, générés à partir de vos passeports, destination et dates.")}</p>
        </div>
        <Link href="/guides/timeline" className="link-more text-[15px]"><span>{tr("What to book when", "Quoi réserver, et quand")}</span><Icon name="arrowRight" size={17} /></Link>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
const PACK_BASE: [string, Localized][] = [
  ["Documents", { en: "Passports (and titre de séjour)", fr: "Passeports (et titre de séjour)" }],
  ["Documents", { en: "Bank cards × 2, some cash", fr: "Cartes bancaires × 2, un peu d'espèces" }],
  ["Documents", { en: "Marriage certificate photo (honeymoon perks)", fr: "Photo de l'acte de mariage (attentions lune de miel)" }],
  ["Tech", { en: "Phones, chargers, power bank", fr: "Téléphones, chargeurs, batterie externe" }],
  ["Tech", { en: "Plug adapter", fr: "Adaptateur de prise" }],
  ["Health", { en: "Medicines and prescriptions", fr: "Médicaments et ordonnances" }],
  ["Health", { en: "Sunscreen and after-sun", fr: "Crème solaire et après-soleil" }],
  ["Clothes", { en: "One dressy outfit each for a special dinner", fr: "Une tenue habillée chacun pour un dîner spécial" }],
  ["Clothes", { en: "Comfortable walking shoes", fr: "Chaussures de marche confortables" }],
];
const PACK_VIBE: Record<string, [string, Localized][]> = {
  beach: [["Clothes", { en: "Swimwear × 2 each", fr: "Maillots × 2 chacun" }], ["Health", { en: "Reef-safe sunscreen", fr: "Crème solaire sans danger pour les récifs" }], ["Extras", { en: "Snorkel masks", fr: "Masques de snorkeling" }]],
  mountain: [["Clothes", { en: "Warm layer and rain jacket", fr: "Polaire et veste de pluie" }], ["Clothes", { en: "Hiking shoes", fr: "Chaussures de randonnée" }]],
  wildlife: [["Clothes", { en: "Neutral colours for safari", fr: "Couleurs neutres pour le safari" }], ["Extras", { en: "Binoculars", fr: "Jumelles" }], ["Health", { en: "Insect repellent", fr: "Anti-moustique" }]],
  adventure: [["Extras", { en: "Daypack and water bottles", fr: "Sac à dos et gourdes" }]],
  city: [["Extras", { en: "Light tote bag for shopping", fr: "Tote bag pour le shopping" }]],
};

export function Packing() {
  const { s, update } = useStore();
  const { tr, L } = useT();
  const [who, setWho] = useState<string>("all");
  const [draft, setDraft] = useState("");
  const chosen = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);
  const generate = () => {
    const vibes = new Set(chosen.flatMap((d) => Object.entries(d.vibes).filter(([, n]) => (n ?? 0) >= 3).map(([v]) => v)));
    const rows = [...PACK_BASE, ...[...vibes].flatMap((v) => PACK_VIBE[v] ?? [])];
    const label = (l: Localized) => L(l);
    update((p) => ({ ...p, packing: [...p.packing, ...rows.filter(([, l]) => !p.packing.some((x) => x.label === label(l))).map(([g, l]) => ({ id: uid(), label: label(l), group: g, who: "both", done: false }))] }));
  };
  const list = s.packing.filter((i) => who === "all" || i.who === who || i.who === "both");
  const groups = [...new Set(list.map((i) => i.group))];
  const set = (id: string, patch: Partial<PackItem>) => update((p) => ({ ...p, packing: p.packing.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  if (!s.packing.length)
    return (
      <Empty
        icon="suitcase"
        title={tr("No packing list yet", "Pas encore de liste")}
        body={tr("We'll start one from your destination's mood and weather. Edit freely after.", "On en prépare une selon l'ambiance et la météo de votre destination. Modifiable ensuite.")}
        action={<button className="btn btn-primary" onClick={generate}><Icon name="sparkle" /> {tr("Make our list", "Préparer notre liste")}</button>}
      />
    );
  const done = s.packing.filter((i) => i.done).length;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented label={tr("For", "Pour")} value={who} onChange={setWho} options={[{ value: "all", label: tr("Both", "Les deux") }, ...s.travellers.map((t) => ({ value: t.id, label: t.name }))]} />
        <div className="flex-1" />
        <span className="num text-[14.5px] text-ink-3">{done}/{s.packing.length} {tr("packed", "dans la valise")}</span>
      </div>
      <form
        className="mb-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          update((p) => ({ ...p, packing: [...p.packing, { id: uid(), label: draft.trim(), group: "Extras", who: who === "all" ? "both" : who, done: false }] }));
          setDraft("");
        }}
      >
        <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={tr("Add something…", "Ajouter quelque chose…")} />
        <button className="btn btn-primary h-11" disabled={!draft.trim()}><Icon name="plus" /></button>
      </form>
      {groups.map((g) => (
        <section key={g} className="card mb-4 px-5 py-3">
          <p className="eyebrow py-2">{g}</p>
          {list.filter((i) => i.group === g).map((i) => (
            <div key={i.id} className="group flex items-center">
              <div className="flex-1"><Checkbox strike checked={i.done} onChange={(v) => set(i.id, { done: v })}>{i.label}</Checkbox></div>
              <button className="icon-btn h-8 w-8 opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => update((p) => ({ ...p, packing: p.packing.filter((x) => x.id !== i.id) }))} aria-label={tr("Remove", "Retirer")}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </section>
      ))}
      <button className="btn btn-ghost btn-sm" onClick={generate}><Icon name="sparkle" size={17} /> {tr("Add suggestions again", "Rajouter les suggestions")}</button>
    </div>
  );
}
