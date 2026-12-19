"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtDate, relTime, useT } from "@/lib/i18n";
import { uid } from "@/lib/model";
import { Icon } from "@/components/Icon";
import { Accordion, Avatar, Checkbox, Confirm, HeartButton, Popover, SearchInput, Sheet, SuccessCheck, Toggle, cx } from "@/components/ui";
import { PRIO, PRIOS, boardPriorities, dueBoost, eff, openBlockers } from "@/lib/priority";
import { FlagGlyph, useSetPrio, whyText } from "./Kanban";
import { LABEL_COLORS, LABEL_HEX, dueState, liveLists, type Board, type BoardCard } from "@/lib/boards";
import { usePlanner } from "./usePlanner";

export function CardSheet({ board, cardId, onClose }: { board: Board; cardId: string | null; onClose: () => void }) {
  const { s, toast } = useStore();
  const { patchCard, moveCard, patchBoard, duplicateCard, meId } = usePlanner();
  const setPrio = useSetPrio();
  const [pick, setPick] = useState("");
  const { tr, lang } = useT();
  const card = board.cards.find((c) => c.id === cardId) ?? null;
  const [kept, setKept] = useState<BoardCard | null>(card);
  useEffect(() => {
    if (card) setKept(card);
  }, [card]);
  const c = card ?? kept;
  const [confirm, setConfirm] = useState(false);
  const [newItem, setNewItem] = useState("");
  const [comment, setComment] = useState("");
  const [justDone, setJustDone] = useState(0);
  if (!c) return null;

  const set = (patch: Partial<BoardCard>) => patchCard(board.id, c.id, patch);
  const lists = liveLists(board);
  const done = c.checklist.filter((x) => x.done).length;
  const pct = c.checklist.length ? Math.round((done / c.checklist.length) * 100) : 0;
  const due = dueState(c);
  const tone = (id: string) => (id === s.travellers[0]?.id ? "clay" : "sage") as "clay" | "sage";

  return (
    <Sheet
      open={!!card}
      onClose={onClose}
      wide
      title={
        <textarea
          key={c.id}
          defaultValue={c.title}
          rows={1}
          aria-label={tr("Card title", "Titre de la carte")}
          className="display -mx-1 w-full resize-none rounded-md bg-transparent px-1 text-[22px] leading-tight [field-sizing:content] hover:bg-linen focus:bg-white focus:outline-none"
          onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== c.title && set({ title: e.target.value.trim() })}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), (e.target as HTMLTextAreaElement).blur())}
        />
      }
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          {tr("in list", "dans la liste")}
          <select
            className="rounded-md bg-linen px-1.5 py-0.5 font-semibold text-ink-2"
            value={c.listId}
            onChange={(e) => moveCard(board.id, c.id, e.target.value) && setJustDone((n) => n + 1)}
            aria-label={tr("Move to list", "Déplacer vers")}
          >
            {lists.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          {justDone > 0 && <SuccessCheck key={justDone} size={18} className="text-sage-600" />}
        </span>
      }
      footer={
        <div className="flex items-center gap-2">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              set({ archived: true });
              onClose();
              toast({ text: tr("Card archived", "Carte archivée"), action: { label: tr("Undo", "Annuler"), run: () => set({ archived: false }) } });
            }}
          >
            <Icon name="layers" size={16} /> {tr("Archive", "Archiver")}
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              duplicateCard(board.id, c.id);
              toast({ text: tr("Card duplicated", "Carte dupliquée"), tone: "success" });
            }}
          >
            <Icon name="layers" size={16} /> {tr("Duplicate", "Dupliquer")}
          </button>
          <button className="btn btn-ghost btn-sm text-brick" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={16} /> {tr("Delete", "Supprimer")}
          </button>
          <span className="flex-1" />
          <span className="text-[13.5px] text-ink-3">{relTime(c.updatedAt, lang)}</span>
        </div>
      }
    >
      {c.cover && <div className="-mx-5 mb-4 h-16 md:-mx-6" style={{ background: LABEL_HEX[c.cover].solid }} />}

      {/* quick row */}
      <div className="mb-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <div>
          <p className="eyebrow mb-1.5">{tr("Who", "Qui")}</p>
          <div className="flex gap-1">
            {s.travellers.map((t) => {
              const on = c.members.includes(t.id);
              return (
                <button
                  key={t.id}
                  aria-pressed={on}
                  title={t.name}
                  onClick={() => set({ members: on ? c.members.filter((x) => x !== t.id) : [...c.members, t.id] })}
                  className={cx("rounded-full transition-[opacity,transform] active:scale-90", !on && "opacity-30 grayscale hover:opacity-70")}
                >
                  <Avatar name={t.name} tone={tone(t.id)} size={30} />
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-1.5">{tr("Due", "Échéance")}</p>
          <div className="flex items-center gap-1.5">
            <input type="date" value={c.due ?? ""} onChange={(e) => set({ due: e.target.value || undefined })} className="field h-8 w-[136px] px-2 text-[14.5px]" aria-label={tr("Due date", "Date d'échéance")} />
          </div>
        </div>
        <div>
          <p className="eyebrow mb-1.5">{tr("Cover", "Couverture")}</p>
          <div className="flex gap-1">
            <button aria-label={tr("No cover", "Sans couverture")} onClick={() => set({ cover: null })} className={cx("h-6 w-6 rounded-[5px] bg-linen", !c.cover && "ring-2 ring-ink ring-offset-1")} />
            {LABEL_COLORS.slice(0, 5).map((k) => (
              <button key={k} aria-label={k} onClick={() => set({ cover: k })} className={cx("h-6 w-6 rounded-[5px]", c.cover === k && "ring-2 ring-ink ring-offset-1")} style={{ background: LABEL_HEX[k].solid }} />
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-1.5">{tr("Want it", "On veut")}</p>
          <div className="flex items-center gap-2">
            <HeartButton
              size="sm"
              on={c.votes.includes(meId)}
              partnerOn={c.votes.some((v) => v !== meId)}
              label={tr("Vote for this", "Voter pour")}
              onToggle={() => set({ votes: c.votes.includes(meId) ? c.votes.filter((v) => v !== meId) : [...c.votes, meId] })}
            />
            <span className="num text-[14.5px] text-ink-3">{c.votes.length}/2</span>
          </div>
        </div>
      </div>

      {/* priority */}
      {(() => {
        const e = eff(boardPriorities(board), c.id);
        const why = whyText(e, tr);
        const boost = dueBoost(c);
        return (
          <div className="mb-5 rounded-[var(--radius-md)] bg-white p-3 shadow-[var(--shadow-1)]">
            <div className="mb-2 flex items-center gap-2">
              <p className="eyebrow flex-1">{tr("Priority", "Priorité")}</p>
              {e.p !== e.set && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-semibold" style={{ background: PRIO[e.p].bg, color: PRIO[e.p].fg }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                  {tr(`Showing as ${PRIO[e.p].en}`, `Affichée en ${PRIO[e.p].fr.toLowerCase()}`)}{why ? ` · ${why}` : ""}
                </span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={tr("Priority", "Priorité")}>
              {PRIOS.map((p) => {
                const on = e.set === p;
                return (
                  <button
                    key={p}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPrio(board, c, p)}
                    className={cx("flex flex-col items-center gap-1 rounded-[var(--radius-sm)] px-1 py-2 text-[13.5px] font-semibold transition-[transform,box-shadow] active:scale-95", on ? "shadow-[0_0_0_2px_currentColor]" : "opacity-70 hover:opacity-100")}
                    style={{ background: PRIO[p].bg, color: PRIO[p].fg }}
                  >
                    <FlagGlyph p={p} size={16} />
                    <span className="truncate">{lang === "fr" ? PRIO[p].fr : PRIO[p].en}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3">
              <Toggle
                checked={c.autoPrio !== false}
                onChange={(v) => set({ autoPrio: v })}
                label={tr("Climb on its own as the date gets close", "Monter toute seule quand la date approche")}
                hint={
                  !c.due
                    ? tr("Add a due date and this card will move up by itself.", "Ajoutez une échéance et la carte montera toute seule.")
                    : boost > 0 && c.autoPrio === false
                      ? tr(`Off: it would be ${PRIO[boost].en} right now.`, `Désactivé : elle serait en ${PRIO[boost].fr.toLowerCase()} maintenant.`)
                      : tr("3 weeks before → medium · 1 week → high · 2 days → urgent", "3 semaines avant → moyenne · 1 semaine → haute · 2 jours → urgente")
                }
              />
            </div>
          </div>
        );
      })()}

      {/* waiting on */}
      {(() => {
        const blockers = (c.blockedBy ?? []).map((id) => board.cards.find((x) => x.id === id && !x.deleted)).filter((x): x is BoardCard => !!x);
        const open = openBlockers(board, c);
        const waitingOnMe = board.cards.filter((x) => !x.deleted && !x.archived && x.blockedBy?.includes(c.id));
        const candidates = board.cards.filter((x) => !x.deleted && !x.archived && x.id !== c.id && !c.blockedBy?.includes(x.id) && (!pick || x.title.toLowerCase().includes(pick.toLowerCase())));
        return (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-2">
              <p className="eyebrow flex-1">{tr("Waiting on", "En attente de")}</p>
              {blockers.length > 0 && !open.length && <span className="text-[13.5px] font-semibold text-sage-700">{tr("All clear, go!", "Tout est prêt, foncez !")}</span>}
            </div>
            <ul className="mb-2 flex flex-col gap-1.5">
              {blockers.map((x) => {
                const ok = !open.includes(x);
                return (
                  <li key={x.id} className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-linen px-2.5 py-1.5 text-[15px]">
                    <Icon name={ok ? "check" : "lock"} size={15} className={ok ? "text-sage-600" : "text-ink-3"} />
                    <span className={cx("min-w-0 flex-1 truncate", ok && "text-ink-3 line-through")}>{x.title}</span>
                    <button className="icon-btn h-7 w-7" aria-label={tr("Remove", "Retirer")} onClick={() => set({ blockedBy: (c.blockedBy ?? []).filter((y) => y !== x.id) })}>
                      <Icon name="close" size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <Popover
              width={300}
              label={tr("Waits on which card?", "Attend quelle carte ?")}
              trigger={({ toggle, open: o }) => (
                <button className="btn btn-secondary btn-sm" onClick={toggle} aria-expanded={o}>
                  <Icon name="plus" size={15} /> {tr("Add a card it waits on", "Ajouter une carte à attendre")}
                </button>
              )}
            >
              {(close) => (
                <div className="p-1.5">
                  <SearchInput value={pick} onChange={setPick} placeholder={tr("Find a card", "Chercher une carte")} autoFocus />
                  <ul className="mt-2 max-h-[240px] overflow-y-auto">
                    {candidates.slice(0, 30).map((x) => (
                      <li key={x.id}>
                        <button
                          className="w-full truncate rounded-[8px] px-2 py-1.5 text-left text-[15px] hover:bg-linen"
                          onClick={() => {
                            set({ blockedBy: [...(c.blockedBy ?? []), x.id] });
                            setPick("");
                            close();
                          }}
                        >
                          {x.title}
                        </button>
                      </li>
                    ))}
                    {!candidates.length && <li className="px-2 py-2 text-[14px] text-ink-3">{tr("No other cards", "Aucune autre carte")}</li>}
                  </ul>
                </div>
              )}
            </Popover>
            {waitingOnMe.length > 0 && (
              <p className="mt-2 text-[14px] text-ink-3">
                {tr("Waiting on this one: ", "Attendent celle-ci : ")}
                <span className="font-semibold text-ink-2">{waitingOnMe.map((x) => x.title).join(", ")}</span>
              </p>
            )}
          </div>
        );
      })()}

      {c.due && (
        <div className={cx("mb-5 flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2", due === "late" ? "bg-brick-50" : due === "soon" ? "bg-ochre-50" : "bg-linen")}>
          <Checkbox checked={!!c.complete} onChange={(v) => set({ complete: v })} strike>
            <span className="font-medium">
              {fmtDate(c.due, lang, { weekday: "long", day: "numeric", month: "long" })}
              {due === "late" && <span className="ml-2 font-semibold text-brick">{tr("Late", "En retard")}</span>}
              {due === "soon" && <span className="ml-2 font-semibold text-[#6e4f12]">{tr("This week", "Cette semaine")}</span>}
            </span>
          </Checkbox>
        </div>
      )}

      {/* labels */}
      <p className="eyebrow mb-2">{tr("Labels", "Étiquettes")}</p>
      <div className="mb-6 flex flex-wrap items-center gap-1.5">
        {board.labels.map((l) => {
          const on = c.labels.includes(l.id);
          return (
            <button
              key={l.id}
              aria-pressed={on}
              onClick={() => set({ labels: on ? c.labels.filter((x) => x !== l.id) : [...c.labels, l.id] })}
              className={cx("inline-flex h-7 items-center gap-1 rounded-[6px] px-2.5 text-[14.5px] font-semibold transition-[opacity,transform] active:scale-95", !on && "opacity-40 hover:opacity-80")}
              style={{ background: LABEL_HEX[l.color].bg, color: LABEL_HEX[l.color].fg }}
            >
              {on && <Icon name="check" size={15} />}
              {l.name}
            </button>
          );
        })}
        <Popover
          width={240}
          label={tr("New label", "Nouvelle étiquette")}
          trigger={({ toggle }) => (
            <button className="icon-btn h-7 w-7 bg-linen" onClick={toggle} aria-label={tr("New label", "Nouvelle étiquette")}>
              <Icon name="plus" size={17} />
            </button>
          )}
        >
          {(close) => (
            <form
              className="p-2"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const name = String(f.get("name") ?? "").trim();
                const color = (f.get("color") as (typeof LABEL_COLORS)[number]) || "sage";
                if (!name) return;
                const id = uid();
                patchBoard(board.id, (b) => ({ ...b, labels: [...b.labels, { id, name, color }] }));
                set({ labels: [...c.labels, id] });
                close();
              }}
            >
              <input name="name" autoFocus placeholder={tr("Label name", "Nom")} className="field h-9 text-[15.5px]" />
              <div className="mt-2 flex gap-1.5">
                {LABEL_COLORS.map((k, i) => (
                  <label key={k} className="cursor-pointer">
                    <input type="radio" name="color" value={k} defaultChecked={i === 0} className="peer sr-only" />
                    <span className="block h-6 w-6 rounded-[5px] peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-1" style={{ background: LABEL_HEX[k].solid }} />
                  </label>
                ))}
              </div>
              <button className="btn btn-primary btn-sm mt-3 w-full">{tr("Create", "Créer")}</button>
            </form>
          )}
        </Popover>
      </div>

      {/* notes */}
      <p className="eyebrow mb-2">{tr("Notes", "Notes")}</p>
      <textarea
        key={c.id + "d"}
        defaultValue={c.desc ?? ""}
        placeholder={tr("Details, addresses, confirmation numbers…", "Détails, adresses, numéros de réservation…")}
        className="field mb-6 min-h-[96px] text-[16px]"
        onBlur={(e) => e.target.value !== (c.desc ?? "") && set({ desc: e.target.value })}
      />

      {/* checklist */}
      <div className="mb-2 flex items-center gap-3">
        <p className="eyebrow">{tr("Checklist", "Checklist")}</p>
        {c.checklist.length > 0 && (
          <>
            <span className="num text-[13.5px] font-semibold text-ink-3">{pct}%</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
              <span className={cx("block h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out)]", pct === 100 ? "bg-sage-600" : "bg-sage-400")} style={{ width: `${pct}%` }} />
            </span>
          </>
        )}
      </div>
      <ul className="mb-2">
        {c.checklist.map((x) => (
          <li key={x.id} className="group flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Checkbox checked={x.done} strike onChange={(v) => set({ checklist: c.checklist.map((y) => (y.id === x.id ? { ...y, done: v } : y)) })}>
                {x.text}
              </Checkbox>
            </div>
            <button className="icon-btn h-7 w-7 opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => set({ checklist: c.checklist.filter((y) => y.id !== x.id) })} aria-label={tr("Remove", "Retirer")}>
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newItem.trim()) return;
          set({ checklist: [...c.checklist, { id: uid(), text: newItem.trim(), done: false }] });
          setNewItem("");
        }}
      >
        <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder={tr("Add an item", "Ajouter un élément")} className="field h-9 text-[15.5px]" />
        <button className="btn btn-secondary btn-sm h-9" disabled={!newItem.trim()}>{tr("Add", "Ajouter")}</button>
      </form>

      <div className="mb-6 rounded-[var(--radius-md)] bg-white px-4 shadow-[var(--shadow-1)]">
        <Accordion title={tr("Link and cost", "Lien et coût")} icon="link" meta={c.cost ? `${c.cost} €` : c.link ? "1" : undefined}>
          <label className="label">{tr("Link", "Lien")}</label>
          <div className="mb-3 flex gap-2">
            <input key={c.id + "l"} defaultValue={c.link ?? ""} placeholder="https://" className="field h-10 text-[15.5px]" onBlur={(e) => set({ link: e.target.value.trim() || undefined })} />
            {c.link && (
              <a href={c.link} target="_blank" rel="noreferrer" className="icon-btn shrink-0 bg-linen" aria-label={tr("Open link", "Ouvrir le lien")}>
                <Icon name="external" size={16} />
              </a>
            )}
          </div>
          <label className="label">{tr("Cost for the two of you (€)", "Coût pour vous deux (€)")}</label>
          <input key={c.id + "c"} type="number" inputMode="decimal" defaultValue={c.cost ?? ""} className="field h-10 w-40 text-[15.5px]" onBlur={(e) => set({ cost: e.target.value ? Number(e.target.value) : undefined })} />
        </Accordion>
      </div>

      {/* comments */}
      <p className="eyebrow mb-3">{tr("Comments", "Commentaires")}</p>
      <form
        className="mb-4 flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!comment.trim()) return;
          set({ comments: [...c.comments, { id: uid(), who: meId, at: new Date().toISOString(), text: comment.trim() }] });
          setComment("");
        }}
      >
        {meId && <Avatar name={s.travellers.find((t) => t.id === meId)?.name ?? "?"} tone={tone(meId)} size={30} />}
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={tr("Write a comment…", "Écrire un commentaire…")} className="field h-10 text-[15.5px]" />
        <button className="btn btn-primary btn-sm h-10" disabled={!comment.trim()}>{tr("Send", "Envoyer")}</button>
      </form>
      <ul className="flex flex-col gap-3 pb-2">
        {[...c.comments].reverse().map((m) => {
          const t = s.travellers.find((x) => x.id === m.who);
          return (
            <li key={m.id} className="flex gap-2.5" style={{ animation: "fade-up 240ms both" }}>
              <Avatar name={t?.name ?? "?"} tone={tone(m.who)} size={30} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px]"><span className="font-semibold">{t?.name}</span> <span className="text-ink-3">{relTime(m.at, lang)}</span></p>
                <p className="mt-0.5 rounded-[var(--radius-sm)] bg-white px-3 py-2 text-[15.5px] shadow-[var(--shadow-1)]">{m.text}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          set({ deleted: true });
          onClose();
        }}
        title={tr("Delete this card?", "Supprimer cette carte ?")}
        body={tr("It disappears for both of you. Archive it instead if you might want it back.", "Elle disparaît pour vous deux. Archivez-la plutôt si vous pourriez en avoir besoin.")}
        confirmLabel={tr("Delete", "Supprimer")}
        cancelLabel={tr("Cancel", "Annuler")}
        danger
      />
    </Sheet>
  );
}
