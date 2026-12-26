"use client";

import { useState } from "react";
import { GIFT } from "@/config/gift";
import { useStore } from "@/lib/store";
import { fmtDate, fmtMoney, useT, daysUntil } from "@/lib/i18n";
import { LEVEL_LABEL } from "@/lib/logic";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar, Confirm, Field, Modal, Range, Segmented, SectionHead, Toggle, cx } from "@/components/ui";
import { TravellerForm, useTripEnd } from "@/components/TravellerForm";

const SECTIONS: { id: string; icon: IconName; en: string; fr: string }[] = [
  { id: "honeymoon", icon: "ring", en: "Our honeymoon", fr: "Notre lune de miel" },
  { id: "travellers", icon: "users", en: "Travellers", fr: "Voyageurs" },
  { id: "preferences", icon: "settings", en: "Preferences", fr: "Préférences" },
  { id: "sharing", icon: "link", en: "Sharing & sync", fr: "Partage et synchro" },
  { id: "start-over", icon: "undo", en: "Start over", fr: "Recommencer" },
  { id: "about", icon: "info", en: "Sources", fr: "Sources" },
];

export default function Account() {
  const { s, update, me, setLocal, lang, setLang, sync, restoreGift, clearPlanning, snapshots, restoreSnapshot, toast, guest, leaveGuest } = useStore();
  const { tr, L } = useT();
  const tripEnd = useTripEnd();
  const [confirm, setConfirm] = useState<"gift" | "clear" | null>(null);
  const [note, setNote] = useState(false);
  const snaps = typeof window !== "undefined" ? snapshots() : [];
  const days = daysUntil(s.wedding.date);

  return (
    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <nav className="sticky top-24">
          <p className="eyebrow mb-3">{tr("Account center", "Centre du compte")}</p>
          <ul className="space-y-0.5">
            {SECTIONS.map((x) => (
              <li key={x.id}>
                <a href={`#${x.id}`} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[15.5px] text-ink-2 transition-colors hover:bg-white hover:text-ink">
                  <Icon name={x.icon} size={16} className="text-ink-3" /> {L(x)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="max-w-[760px] space-y-14">
        <header>
          <h1 className="display text-[34px] leading-tight md:text-[44px]">{tr("Account center", "Centre du compte")}</h1>
          <p className="mt-1.5 text-[16px] text-ink-3">{tr("Everything about the two of you and the trip, in one place. Changes save on their own.", "Tout sur vous deux et le voyage, au même endroit. Les changements s'enregistrent tout seuls.")}</p>
        </header>

        <section id="honeymoon" className="scroll-mt-24">
          <SectionHead title={tr("Our honeymoon", "Notre lune de miel")} />
          <div className="card p-5 md:p-6">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Field label={tr("Wedding date", "Date du mariage")} hint={days != null && days >= 0 ? tr(`${days} days to go`, `Plus que ${days} jours`) : undefined}>
                <input type="date" className="field" value={s.wedding.date} onChange={(e) => update((p) => ({ ...p, wedding: { ...p.wedding, date: e.target.value } }))} />
              </Field>
              <Field label={tr("Where", "Où")}>
                <input className="field" value={s.wedding.place} onChange={(e) => update((p) => ({ ...p, wedding: { ...p.wedding, place: e.target.value } }))} />
              </Field>
            </div>
            <div id="trip" className="mt-2 grid gap-x-4 border-t border-line pt-5 sm:grid-cols-2">
              <Field label={tr("Departure", "Départ")} hint={s.trip.start ? fmtDate(s.trip.start, lang, { weekday: "long", day: "numeric", month: "long" }) : undefined}>
                <input type="date" className="field" value={s.trip.start ?? ""} onChange={(e) => update((p) => ({ ...p, trip: { ...p.trip, start: e.target.value || null } }))} />
              </Field>
              <Field label={tr("Back home", "Retour")} hint={tr("Follows the number of nights", "Suit le nombre de nuits")}>
                <input className="field" disabled value={tripEnd ? fmtDate(tripEnd, lang) : "—"} />
              </Field>
            </div>
            <Toggle checked={s.trip.flexible} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, flexible: v } }))} label={tr("Our dates are flexible", "Nos dates sont flexibles")} hint={tr("A few days either way for better prices.", "Quelques jours de plus ou de moins pour de meilleurs prix.")} />
            <div className="mt-5 space-y-6">
              <Range label={tr("Nights", "Nuits")} min={4} max={28} value={s.trip.nights} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, nights: v } }))} format={(v) => String(v)} />
              <Range label={tr("Total budget for two", "Budget total à deux")} min={2000} max={30000} step={500} value={s.trip.budget} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, budget: v } }))} format={(v) => fmtMoney(v, lang)} />
              <div>
                <span className="label">{tr("Comfort level", "Niveau de confort")}</span>
                <Segmented full label="Level" value={s.trip.level} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, level: v } }))} options={(["budget", "mid", "luxury"] as const).map((l) => ({ value: l, label: LEVEL_LABEL[l][lang] }))} />
              </div>
            </div>
          </div>
        </section>

        <section id="travellers" className="scroll-mt-24">
          <SectionHead title={tr("Travellers", "Voyageurs")} sub={tr("Departure, documents and preferences for each of you. Never any passport numbers.", "Départ, documents et préférences pour chacun. Jamais de numéro de passeport.")} />
          <div className="space-y-5">
            {s.travellers.map((t, i) => (
              <div key={t.id} className="card p-5 md:p-6">
                <div className="mb-5 flex items-center gap-3">
                  <Avatar name={t.name || "?"} tone={i === 0 ? "clay" : "sage"} size={44} />
                  <div>
                    <p className="text-[17px] font-semibold">{t.name}</p>
                    <p className="text-[14.5px] text-ink-3">{L(t.nickname)}</p>
                  </div>
                </div>
                <TravellerForm t={t} tripEnd={tripEnd} onChange={(nt) => update((p) => ({ ...p, travellers: p.travellers.map((x) => (x.id === t.id ? nt : x)) }))} />
              </div>
            ))}
          </div>
        </section>

        <section id="preferences" className="scroll-mt-24">
          <SectionHead title={tr("Preferences", "Préférences")} />
          <div className="card space-y-5 p-5 md:p-6">
            <div>
              <span className="label">{tr("My language", "Ma langue")}</span>
              <Segmented label={tr("Language", "Langue")} value={lang} onChange={setLang} options={[{ value: "fr", label: "Français" }, { value: "en", label: "English" }]} />
              <p className="hint">{tr("Each of you can keep your own.", "Chacun peut garder la sienne.")}</p>
            </div>
            <div>
              <span className="label">{tr("Who's using this device", "Qui utilise cet appareil")}</span>
              {guest ? (
                <button className="btn btn-secondary btn-sm" onClick={leaveGuest}><Icon name="undo" size={15} /> {tr("Leave guest mode", "Quitter le mode invité")}</button>
              ) : (
                <Segmented label="Who" value={me?.id ?? ""} onChange={(id) => setLocal({ me: id })} options={s.travellers.map((t) => ({ value: t.id, label: t.name }))} />
              )}
            </div>
          </div>
        </section>

        <section id="sharing" className="scroll-mt-24">
          <SectionHead title={tr("Sharing & sync", "Partage et synchro")} />
          <div className="card p-5 md:p-6">
            <p className="flex items-center gap-2 text-[16px] font-semibold">
              <span className={cx("h-2.5 w-2.5 rounded-full", sync === "synced" ? "bg-sage-500" : sync === "local" ? "bg-ink-3" : "bg-ochre")} />
              {sync === "local" ? tr("Saved on this device only", "Enregistré sur cet appareil seulement") : sync === "synced" ? tr("Shared between you two", "Partagé entre vous deux") : tr("Syncing…", "Synchronisation…")}
            </p>
            <p className="mt-2 text-[15.5px] text-ink-3">
              {guest
                ? tr("You're visiting as a guest. Your hearts and plans stay on this device and never reach the couple's space.", "Vous visitez en invité. Vos cœurs et vos projets restent sur cet appareil et n'arrivent jamais dans l'espace du couple.")
                : sync === "local"
                ? tr("Shared syncing isn't switched on yet, so each device keeps its own copy.", "La synchro partagée n'est pas encore activée : chaque appareil garde sa copie.")
                : tr("Open this same link on any phone or computer: hearts, rankings and the board update for both of you within seconds. No email or password needed.", "Ouvrez ce même lien sur n'importe quel téléphone ou ordinateur : cœurs, classements et tableau se mettent à jour pour vous deux en quelques secondes. Ni e-mail ni mot de passe.")}
            </p>
            <button
              className="btn btn-secondary mt-4"
              onClick={() => {
                navigator.clipboard?.writeText(location.origin);
                toast({ text: tr("Link copied", "Lien copié"), tone: "success" });
              }}
            >
              <Icon name="link" size={16} /> {tr("Copy our link", "Copier notre lien")}
            </button>
          </div>
        </section>

        <section id="start-over" className="scroll-mt-24">
          <SectionHead title={tr("Start over", "Recommencer")} sub={tr("Both keep a restorable copy of what you had, on this device.", "Les deux gardent une copie restaurable sur cet appareil.")} />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card flex flex-col p-5">
              <Icon name="gift" className="mb-3 text-clay-500" size={22} />
              <p className="font-semibold">{guest ? tr("Restore the starting setup", "Restaurer la configuration de départ") : tr(`Restore ${GIFT.from}'s setup`, `Restaurer la config de ${GIFT.from}`)}</p>
              <p className="mt-1 flex-1 text-[15px] text-ink-3">{tr("Names, nicknames, wedding, airports and trip settings go back to how they were gifted. Your planning stays.", "Noms, surnoms, mariage, aéroports et réglages du voyage reviennent comme au premier jour. Votre organisation reste.")}</p>
              <div className="mt-4 flex gap-2">
                <button className="btn btn-secondary btn-sm" onClick={() => setConfirm("gift")}>{tr("Restore", "Restaurer")}</button>
                {!guest && <button className="btn btn-ghost btn-sm" onClick={() => setNote(true)}>{tr("Read the note again", "Relire le mot")}</button>}
              </div>
            </div>
            <div className="card flex flex-col p-5">
              <Icon name="trash" className="mb-3 text-brick" size={22} />
              <p className="font-semibold">{tr("Clear our planning", "Effacer notre organisation")}</p>
              <p className="mt-1 flex-1 text-[15px] text-ink-3">{tr("Hearts, shortlist, rankings, the board, to-dos and packing. Profiles stay.", "Cœurs, sélection, classements, tableau, tâches et valise. Les profils restent.")}</p>
              <button className="btn btn-sm mt-4 self-start text-brick ring-1 ring-brick/30 hover:bg-brick-50" onClick={() => setConfirm("clear")}>{tr("Clear", "Effacer")}</button>
            </div>
          </div>
          {snaps.length > 0 && (
            <div className="card mt-4 p-5">
              <p className="mb-3 text-[15.5px] font-semibold">{tr("Saved copies on this device", "Copies sur cet appareil")}</p>
              <ul className="divide-y divide-line text-[15.5px]">
                {snaps.map((x) => (
                  <li key={x.at} className="flex items-center gap-3 py-2.5">
                    <span className="flex-1">{x.label}<span className="block text-[14px] text-ink-3">{fmtDate(x.at, lang, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</span></span>
                    <button className="btn btn-ghost btn-sm" onClick={() => { restoreSnapshot(x.at); toast({ text: tr("Restored", "Restauré"), tone: "success" }); }}>{tr("Restore", "Restaurer")}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section id="about" className="scroll-mt-24 pb-10">
          <SectionHead title={tr("Where the data comes from", "D'où viennent les données")} />
          <ul className="card divide-y divide-line px-5 text-[15.5px]">
            {[
              ["Open-Meteo", tr("weather history and forecasts", "historique et prévisions météo")],
              ["Wikivoyage, Wikipedia", tr("places, practical info and summaries (CC BY-SA)", "adresses, infos pratiques et résumés (CC BY-SA)")],
              ["Unsplash, Wikimedia Commons", tr("photos, credited on each image", "photos, créditées sur chaque image")],
              ["OpenStreetMap, OpenFreeMap", tr("maps", "cartes")],
              ["Passport Index dataset", tr("entry rules by passport", "règles d'entrée par passeport")],
              [tr("European Central Bank", "Banque centrale européenne"), tr("exchange rates", "taux de change")],
            ].map(([a, b]) => (
              <li key={a} className="flex justify-between gap-4 py-3"><span className="font-medium">{a}</span><span className="text-right text-ink-3">{b}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] text-ink-3">{tr("Costs and flight times are editorial estimates from Paris; always confirm prices and rules before booking.", "Coûts et temps de vol sont des estimations depuis Paris ; confirmez toujours prix et règles avant de réserver.")}</p>
        </section>
      </div>

      <Confirm
        open={confirm === "gift"}
        onClose={() => setConfirm(null)}
        onConfirm={() => { restoreGift(); toast({ text: tr("Setup restored", "Configuration restaurée"), tone: "success" }); }}
        title={guest ? tr("Restore the starting setup?", "Restaurer la configuration de départ ?") : tr(`Restore ${GIFT.from}'s setup?`, `Restaurer la config de ${GIFT.from} ?`)}
        body={guest ? tr("Your profile and trip settings go back to the start. A copy of the current version is kept on this device.", "Votre profil et vos réglages reviennent au départ. Une copie de la version actuelle est gardée sur cet appareil.") : tr("Your profiles and trip settings go back to the gifted version, and you'll see the short setup review again. A copy of the current version is kept on this device.", "Vos profils et réglages reviennent à la version offerte, et vous reverrez la courte vérification. Une copie de la version actuelle est gardée sur cet appareil.")}
        confirmLabel={tr("Restore", "Restaurer")}
        cancelLabel={tr("Cancel", "Annuler")}
      />
      <Confirm
        open={confirm === "clear"}
        onClose={() => setConfirm(null)}
        onConfirm={() => { clearPlanning(); toast({ text: tr("Planning cleared", "Organisation effacée") }); }}
        danger
        title={tr("Clear all planning?", "Tout effacer ?")}
        body={tr("This clears hearts, rankings, the board, to-dos and packing for both of you. A copy is kept on this device so you can restore it.", "Cela efface cœurs, classements, tableau, tâches et valise pour vous deux. Une copie est gardée sur cet appareil pour pouvoir la restaurer.")}
        confirmLabel={tr("Clear", "Effacer")}
        cancelLabel={tr("Keep everything", "Tout garder")}
      />
      <Modal open={note} onClose={() => setNote(false)} title={tr(`A note from ${GIFT.from}`, `Un mot de ${GIFT.from}`)}>
        <p className="display text-[19px] leading-relaxed text-ink-2 italic">{lang === "fr" ? `« ${GIFT.note.fr} »` : `“${GIFT.note.en}”`}</p>
      </Modal>
    </div>
  );
}
