"use client";

import { dname } from "@/lib/logic";
import { useEffect, useState } from "react";
import { BY_ID } from "@/data/destinations";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { ITEM_KINDS, ITEM_STATUSES, uid, type ItemKind, type ItemStatus, type PlanItem } from "@/lib/model";
import { Icon, type IconName } from "./Icon";
import { Confirm, Field, Sheet, Tip, cx } from "./ui";

export const KIND_META: Record<ItemKind, { icon: IconName; en: string; fr: string }> = {
  flight: { icon: "plane", en: "Flight", fr: "Vol" },
  stay: { icon: "bed", en: "Stay", fr: "Hébergement" },
  transfer: { icon: "car", en: "Transfer", fr: "Transfert" },
  activity: { icon: "ticket", en: "Activity", fr: "Activité" },
  food: { icon: "fork", en: "Restaurant", fr: "Restaurant" },
  insurance: { icon: "shield", en: "Insurance", fr: "Assurance" },
  document: { icon: "passport", en: "Document", fr: "Document" },
  other: { icon: "dots", en: "Other", fr: "Autre" },
};
export const STATUS_META: Record<ItemStatus, { en: string; fr: string; dot: string }> = {
  idea: { en: "Ideas", fr: "Idées", dot: "bg-ink-3" },
  shortlisted: { en: "Shortlisted", fr: "Présélection", dot: "bg-ochre" },
  chosen: { en: "Chosen", fr: "Choisi", dot: "bg-clay-400" },
  booked: { en: "Booked", fr: "Réservé", dot: "bg-sage-500" },
  confirmed: { en: "Confirmed & paid", fr: "Confirmé et payé", dot: "bg-sage-800" },
};

/* ------------------------------------------------------------------ */
/*  Add / edit an item                                                 */
/* ------------------------------------------------------------------ */
export function ItemSheet({ item, onClose, kind }: { item: PlanItem | "new" | null; onClose: () => void; kind?: ItemKind }) {
  const { s, me, update, toast } = useStore();
  const { tr, L, lang } = useT();
  const blank = (): PlanItem => ({ id: uid(), kind: kind ?? "stay", title: "", status: "idea", destId: s.choice.destIds[0], likes: me ? [me.id] : [], createdBy: me?.id ?? "", updatedAt: "" });
  const [draft, setDraft] = useState<PlanItem | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  useEffect(() => {
    if (item === null) return;
    setDraft(item === "new" ? blank() : item);
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);
  const d = draft;
  const isNew = item === "new";
  const set = <K extends keyof PlanItem>(k: K, v: PlanItem[K]) => d && setDraft({ ...d, [k]: v });
  const destOptions = [...new Set([...s.choice.destIds, ...s.shortlist])].filter((id) => BY_ID[id]);

  const save = () => {
    if (!d) return;
    if (!d.title.trim()) {
      setErr(tr("Give it a name", "Donnez-lui un nom"));
      return;
    }
    const next = { ...d, title: d.title.trim(), updatedAt: new Date().toISOString() };
    update(
      (p) => ({ ...p, items: isNew ? [...p.items, next] : p.items.map((x) => (x.id === next.id ? next : x)) }),
      isNew ? { en: `added ${next.title}`, fr: `a ajouté ${next.title}` } : undefined,
    );
    toast({ text: isNew ? tr("Added to the plan", "Ajouté au plan") : tr("Saved", "Enregistré"), tone: "success" });
    setDraft(null);
    setErr(null);
    onClose();
  };
  const remove = () => {
    if (!d) return;
    const backup = d;
    update((p) => ({ ...p, items: p.items.filter((x) => x.id !== d.id) }));
    toast({ text: tr(`Deleted ${d.title}`, `${d.title} supprimé`), action: { label: tr("Undo", "Annuler"), run: () => update((p) => ({ ...p, items: [...p.items, backup] })) } });
    setDraft(null);
    onClose();
  };
  const close = () => {
    setDraft(null);
    setErr(null);
    onClose();
  };

  return (
    <Sheet
      open={!!item}
      onClose={close}
      title={isNew ? tr("Add to the plan", "Ajouter au plan") : d?.title || ""}
      wide
      footer={
        <div className="flex items-center gap-2">
          {!isNew && <button className="btn btn-ghost text-brick" onClick={() => setDel(true)}><Icon name="trash" size={16} /> {tr("Delete", "Supprimer")}</button>}
          <div className="flex-1" />
          <button className="btn btn-ghost" onClick={close}>{tr("Cancel", "Annuler")}</button>
          <button className="btn btn-primary" onClick={save}>{isNew ? tr("Add", "Ajouter") : tr("Save", "Enregistrer")}</button>
        </div>
      }
    >
      {d && (
        <div>
          <div className="mb-5 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {ITEM_KINDS.map((k) => (
              <button key={k} onClick={() => set("kind", k)} aria-pressed={d.kind === k} className={cx("flex flex-col items-center gap-1 rounded-[var(--radius-sm)] py-2.5 text-[11.5px] font-medium transition-colors", d.kind === k ? "bg-ink text-ivory" : "bg-white text-ink-2 shadow-[var(--shadow-1)] hover:bg-linen")}>
                <Icon name={KIND_META[k].icon} size={18} />
                {L(KIND_META[k])}
              </button>
            ))}
          </div>
          <Field label={tr("Name", "Nom")} error={err}>
            <input className="field" autoFocus={isNew} aria-invalid={!!err} value={d.title} onChange={(e) => { set("title", e.target.value); setErr(null); }} placeholder={tr("e.g. Paris → Malé, Air France", "ex. Paris → Malé, Air France")} />
          </Field>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field label={tr("Status", "Statut")}>
              <select className="field" value={d.status} onChange={(e) => set("status", e.target.value as ItemStatus)}>
                {ITEM_STATUSES.map((st) => <option key={st} value={st}>{L(STATUS_META[st])}</option>)}
              </select>
            </Field>
            <Field label={tr("Destination", "Destination")}>
              <select className="field" value={d.destId ?? ""} onChange={(e) => set("destId", e.target.value || undefined)}>
                <option value="">{tr("Not specific", "Pas de destination précise")}</option>
                {destOptions.map((id) => <option key={id} value={id}>{dname(BY_ID[id], lang)}</option>)}
              </select>
            </Field>
            <Field label={d.kind === "stay" ? tr("Check-in", "Arrivée") : tr("Date", "Date")}>
              <input type="date" className="field" value={d.date ?? ""} onChange={(e) => set("date", e.target.value || undefined)} />
            </Field>
            {d.kind === "stay" ? (
              <Field label={tr("Check-out", "Départ")}>
                <input type="date" className="field" value={d.endDate ?? ""} min={d.date} onChange={(e) => set("endDate", e.target.value || undefined)} />
              </Field>
            ) : (
              <Field label={tr("Time", "Heure")}>
                <input type="time" className="field" value={d.time ?? ""} onChange={(e) => set("time", e.target.value || undefined)} />
              </Field>
            )}
            <Field label={tr("Cost for both (€)", "Coût pour deux (€)")}>
              <input type="number" inputMode="decimal" min={0} className="field num" value={d.cost ?? ""} onChange={(e) => set("cost", e.target.value === "" ? undefined : Number(e.target.value))} />
            </Field>
            <Field label={tr("Already paid (€)", "Déjà payé (€)")}>
              <input type="number" inputMode="decimal" min={0} className="field num" value={d.paid ?? ""} onChange={(e) => set("paid", e.target.value === "" ? undefined : Number(e.target.value))} />
            </Field>
            <Field label={tr("Link", "Lien")}>
              <input type="url" className="field" value={d.link ?? ""} onChange={(e) => set("link", e.target.value || undefined)} placeholder="https://" />
            </Field>
            <Field label={tr("Booking reference", "Référence de réservation")}>
              <input className="field" value={d.ref ?? ""} onChange={(e) => set("ref", e.target.value || undefined)} />
            </Field>
          </div>
          <Field label={tr("Address", "Adresse")}>
            <input className="field" value={d.address ?? ""} onChange={(e) => set("address", e.target.value || undefined)} />
          </Field>
          <Field label={tr("Notes", "Notes")}>
            <textarea className="field" value={d.notes ?? ""} onChange={(e) => set("notes", e.target.value || undefined)} />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-3">{tr("Who's in?", "Qui est partant ?")}</span>
            {s.travellers.map((t) => {
              const on = d.likes.includes(t.id);
              return (
                <Tip key={t.id} text={t.id === me?.id ? tr("Tap to agree", "Touchez pour approuver") : tr(`Only ${t.name} can change this`, `Seul·e ${t.name} peut changer ça`)}>
                  <button disabled={t.id !== me?.id} className="chip" aria-pressed={on} onClick={() => set("likes", on ? d.likes.filter((x) => x !== t.id) : [...d.likes, t.id])}>
                    <Icon name="thumbUp" size={14} /> {t.name}
                  </button>
                </Tip>
              );
            })}
          </div>
          {d.kind === "flight" && <QuickLinks kind="flight" destId={d.destId} />}
          {d.kind === "stay" && <QuickLinks kind="stay" destId={d.destId} />}
        </div>
      )}
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={remove} danger title={tr("Delete this item?", "Supprimer cet élément ?")} body={tr("You can undo right after.", "Vous pourrez annuler juste après.")} confirmLabel={tr("Delete", "Supprimer")} cancelLabel={tr("Keep", "Garder")} />
    </Sheet>
  );
}

/** Pre-filled searches so the right tab opens in one tap. */
function QuickLinks({ kind, destId }: { kind: "flight" | "stay"; destId?: string }) {
  const { s } = useStore();
  const { tr } = useT();
  const d = destId ? BY_ID[destId] : null;
  if (!d) return null;
  const start = s.trip.start;
  const end = start ? new Date(new Date(start + "T12:00").getTime() + s.trip.nights * 86400000).toISOString().slice(0, 10) : "";
  const airport = s.travellers[0]?.airport ?? "CDG";
  const links =
    kind === "flight"
      ? [{ label: "Google Flights", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${airport} to ${d.name} ${start ?? ""} return ${end}`)}` }]
      : [
          { label: "Booking.com", url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(d.guidePages[0] ?? d.name)}&group_adults=2&no_rooms=1${start ? `&checkin=${start}&checkout=${end}` : ""}` },
          { label: "Airbnb", url: `https://www.airbnb.com/s/${encodeURIComponent(d.guidePages[0] ?? d.name)}/homes?adults=2${start ? `&checkin=${start}&checkout=${end}` : ""}` },
        ];
  return (
    <div className="mt-5 rounded-[var(--radius-md)] bg-linen p-4">
      <p className="mb-2 text-[13px] font-semibold">{tr("Search with our dates", "Rechercher à nos dates")}</p>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
            {l.label} <Icon name="external" size={14} />
          </a>
        ))}
      </div>
    </div>
  );
}

/**
 * Gooey "+" (transition 5): the plus melts into four quick-add bubbles.
 * An SVG blur + alpha-threshold filter makes the bubbles look like they pour out of the button.
 */
export function GooeyAdd({ onPick }: { onPick: (k: ItemKind) => void }) {
  const { tr, L } = useT();
  const [open, setOpen] = useState(false);
  const kinds: ItemKind[] = ["flight", "stay", "activity", "food"];
  return (
    <div className="fixed right-5 bottom-24 z-30 md:right-8 md:bottom-8">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="g" />
          <feComposite in="SourceGraphic" in2="g" operator="atop" />
        </filter>
      </svg>
      <div className="relative h-14 w-14" style={{ filter: "url(#goo)" }}>
        {kinds.map((k, i) => (
          <span
            key={k}
            aria-hidden
            className="absolute inset-1 rounded-full bg-clay-500 transition-transform duration-500 ease-[var(--ease-spring)]"
            style={{ transform: open ? `translateY(${-(i + 1) * 60}px)` : "none", transitionDelay: `${open ? i * 45 : (3 - i) * 30}ms` }}
          />
        ))}
        <span aria-hidden className="absolute inset-0 rounded-full bg-clay-500" />
      </div>
      {/* Real, accessible buttons sit on top of the goo */}
      {kinds.map((k, i) => (
        <button
          key={k}
          onClick={() => { setOpen(false); onPick(k); }}
          tabIndex={open ? 0 : -1}
          aria-hidden={!open}
          className="absolute right-1 bottom-1 flex h-12 items-center gap-2 transition-[transform,opacity] duration-500 ease-[var(--ease-spring)]"
          style={{ transform: open ? `translateY(${-(i + 1) * 60}px)` : "none", opacity: open ? 1 : 0, transitionDelay: `${open ? i * 45 : 0}ms`, pointerEvents: open ? "auto" : "none" }}
        >
          <span className="rounded-full bg-ink px-2.5 py-1 text-[12.5px] font-semibold whitespace-nowrap text-ivory shadow-[var(--shadow-2)]">{L(KIND_META[k])}</span>
          <span className="grid h-12 w-12 place-items-center text-white"><Icon name={KIND_META[k].icon} size={20} /></span>
        </button>
      ))}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? tr("Close", "Fermer") : tr("Add to the plan", "Ajouter au plan")}
        className="absolute inset-0 grid place-items-center rounded-full text-white shadow-[0_12px_28px_-10px_rgb(184_92_56/0.8)] transition-transform active:scale-90"
      >
        <Icon name="plus" size={26} className="transition-transform duration-300 ease-[var(--ease-spring)]" style={{ transform: open ? "rotate(135deg)" : "none" }} />
      </button>
    </div>
  );
}
