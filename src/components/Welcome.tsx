"use client";

import { useState } from "react";
import { GIFT } from "@/config/gift";
import { useStore } from "@/lib/store";
import { fmtDate, fmtMoney, useT, daysUntil } from "@/lib/i18n";
import type { Lang } from "@/lib/model";
import { Icon } from "./Icon";
import { Avatar, Confetti, Field, Range, Segmented, Stepper, cx } from "./ui";
import { TravellerForm, useTripEnd } from "./TravellerForm";
import { Logo } from "./Shell";
import { LEVEL_LABEL } from "@/lib/logic";

/**
 * First run, in three moments:
 * 1. the gift reveal with Marc's note (once for the couple),
 * 2. "who's here?" (once per device),
 * 3. a short review of what Marc pre-filled (once for the couple, skippable).
 */
export function Welcome() {
  const { s, local } = useStore();
  if (!s.giftOpenedAt) return <GiftReveal />;
  if (!local.me) return <WhoIsHere />;
  return <Review />;
}

function GiftReveal() {
  const { update, setLocal, local } = useStore();
  const [lang, setLang] = useState<Lang>((local.ui.lang as Lang) ?? "fr");
  const [opened, setOpened] = useState(false);
  const [fire, setFire] = useState(0);
  const names = GIFT.travellers.map((t) => t.name).join(lang === "fr" ? " et " : " & ");
  const tr = (en: string, fr: string) => (lang === "fr" ? fr : en);

  return (
    <div className="bg-grain-sage relative grid min-h-svh place-items-center overflow-hidden px-5 py-10 text-ivory">
      <div className="absolute top-5 right-5">
        <Segmented
          size="sm"
          label="Language"
          value={lang}
          onChange={(l) => {
            setLang(l);
            setLocal({ ui: { ...local.ui, lang: l } });
          }}
          options={[
            { value: "fr", label: "FR" },
            { value: "en", label: "EN" },
          ]}
        />
      </div>
      <Confetti fire={fire} />
      {!opened ? (
        <div className="text-center">
          <p className="eyebrow mb-4 text-ivory/70" style={{ animation: "fade-up 600ms 100ms both" }}>
            {tr(`For ${names}`, `Pour ${names}`)}
          </p>
          <h1 className="display text-[44px] leading-[1.05] md:text-[64px]" style={{ animation: "text-reveal 900ms 250ms var(--ease-out) both" }}>
            {tr("Something for", "Un petit quelque chose")}
            <br />
            <span className="italic text-clay-200">{tr("the honeymoon", "pour la lune de miel")}</span>
          </h1>
          <button
            onClick={() => {
              setOpened(true);
              setFire(Date.now());
            }}
            className="group mx-auto mt-12 grid place-items-center"
            style={{ animation: "fade-up 600ms 900ms both" }}
            aria-label={tr("Open the gift", "Ouvrir le cadeau")}
          >
            <span className="relative grid h-28 w-28 place-items-center rounded-full bg-ivory text-clay-500 shadow-2xl transition-transform duration-300 group-hover:scale-105 group-active:scale-95">
              <span className="absolute inset-0 rounded-full border border-ivory/60" style={{ animation: "ripple 2.4s ease-out infinite" }} />
              <span className="absolute inset-0 rounded-full border border-ivory/40" style={{ animation: "ripple 2.4s 1.2s ease-out infinite" }} />
              <Icon name="gift" size={44} strokeWidth={1.4} />
            </span>
            <span className="mt-5 text-[16px] font-semibold tracking-wide">{tr("Open it", "Ouvrir")}</span>
          </button>
        </div>
      ) : (
        <div className="w-full max-w-[560px]" style={{ animation: "modal-in 600ms var(--ease-out) both" }}>
          <div className="bg-paper rounded-[var(--radius-xl)] p-7 text-ink shadow-2xl md:p-10">
            <div className="mb-6 flex items-center gap-3">
              <Logo size={36} />
              <div>
                <p className="display text-[22px] leading-none">
                  Honeymoon <span className="italic text-clay-500">HQ</span>
                </p>
                <p className="mt-1 text-[14px] text-ink-3">{tr("Your honeymoon headquarters", "Le QG de votre lune de miel")}</p>
              </div>
            </div>
            <blockquote className="display hang text-[19px] leading-relaxed text-ink-2 italic md:text-[21px]">
              {/* The opening mark hangs in the margin so the text block stays aligned (polish tip 17). */}
              <span aria-hidden className="-ml-[0.62em] inline-block w-[0.62em]">{lang === "fr" ? "«\u00a0" : "“"}</span>
              {lang === "fr" ? `${GIFT.note.fr}\u00a0»` : `${GIFT.note.en}”`}
            </blockquote>
            <div className="mt-8 grid grid-cols-3 gap-3 text-center">
              {[
                { icon: "compass" as const, t: tr("Explore", "Explorer"), d: tr("100+ places", "100+ destinations") },
                { icon: "heart" as const, t: tr("Decide", "Décider"), d: tr("together", "ensemble") },
                { icon: "board" as const, t: tr("Plan", "Organiser"), d: tr("every detail", "chaque détail") },
              ].map((x, i) => (
                <div key={x.t} className="rounded-[var(--radius-md)] bg-white/70 p-3 shadow-[var(--shadow-1)]" style={{ animation: `fade-up 500ms ${400 + i * 120}ms both` }}>
                  <Icon name={x.icon} className="mx-auto mb-1.5 text-sage-600" />
                  <p className="text-[15px] font-semibold">{x.t}</p>
                  <p className="text-[13.5px] text-ink-3">{x.d}</p>
                </div>
              ))}
            </div>
            <button
              className="btn btn-primary btn-lg mt-8 w-full"
              onClick={() => update((p) => ({ ...p, giftOpenedAt: new Date().toISOString(), travellers: p.travellers.map((t) => ({ ...t, language: lang })) }))}
            >
              {tr("Let's start", "C'est parti")} <Icon name="arrowRight" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function WhoIsHere() {
  const { s, setLocal, enterGuest } = useStore();
  const { tr, L } = useT();
  const names = s.travellers.map((t) => t.name).join(tr(" and ", " et "));
  return (
    <div className="bg-paper grid min-h-svh place-items-center px-5">
      <div className="w-full max-w-md text-center" style={{ animation: "fade-up 400ms both" }}>
        <Logo size={40} />
        <h1 className="display mt-5 text-[34px] leading-tight">{tr("Who's here?", "Qui est là ?")}</h1>
        <p className="mt-2 text-ink-3">{tr("So we know whose hearts and votes are whose. You can switch any time.", "Pour savoir à qui sont les cœurs et les votes. Vous pourrez changer à tout moment.")}</p>
        <div className="mt-8 grid grid-cols-2 gap-4">
          {s.travellers.map((t, i) => (
            <button key={t.id} onClick={() => setLocal({ me: t.id })} className="card card-hover press flex flex-col items-center gap-3 p-6" style={{ animation: `fade-up 400ms ${150 + i * 100}ms both` }}>
              <Avatar name={t.name} tone={i === 0 ? "clay" : "sage"} size={64} />
              <span>
                <span className="block text-[17px] font-semibold">{t.name}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-ink-3">{L(t.nickname)}</span>
              </span>
            </button>
          ))}
        </div>
        <button onClick={enterGuest} className="card card-hover press mt-4 flex w-full items-center gap-4 p-4 text-left" style={{ animation: "fade-up 400ms 350ms both" }}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-linen text-ink-2"><Icon name="compass" /></span>
          <span>
            <span className="block text-[16px] font-semibold">{tr("Look around as a guest", "Visiter en invité")}</span>
            <span className="block text-[14px] leading-snug text-ink-3">{tr(`${names}'s plans stay untouched.`, `Sans toucher aux projets de ${names}.`)}</span>
          </span>
        </button>
      </div>
    </div>
  );
}

function Review() {
  const { s, update, me, toast } = useStore();
  const { tr, lang } = useT();
  const [step, setStep] = useState(0);
  const tripEnd = useTripEnd();
  const steps = [tr("Our wedding", "Notre mariage"), tr("The two of you", "Vous deux"), tr("The trip, roughly", "Le voyage, en gros")];
  const days = daysUntil(s.wedding.date);

  const finish = () => {
    update((p) => ({ ...p, reviewedAt: new Date().toISOString() }), { en: "set up Honeymoon HQ", fr: "a configuré le QG" });
    toast({ text: tr("All set. Welcome home!", "Tout est prêt. Bienvenue !"), tone: "success" });
  };

  return (
    <div className="bg-paper min-h-svh">
      <div className="mx-auto max-w-[640px] px-5 pt-8 pb-28">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Logo />
          <button className="btn btn-ghost btn-sm" onClick={finish}>
            {tr("Skip, it's all good", "Passer, tout est bon")}
          </button>
        </div>
        <Stepper steps={steps} current={step} />
        <div key={step} className="mt-8" style={{ animation: "fade-up 320ms both" }}>
          <p className="eyebrow mb-2">{tr(`Step ${step + 1} of 3`, `Étape ${step + 1} sur 3`)}</p>
          {step === 0 && (
            <>
              <h1 className="display text-[32px] leading-tight">{tr(`Hello ${me?.name}! Marc filled this in. Is it right?`, `Bonjour ${me?.name} ! Marc a tout pré-rempli. C'est juste ?`)}</h1>
              <p className="mt-2 mb-6 text-ink-3">{tr("Everything here can be changed later in the account center.", "Tout cela reste modifiable dans le centre du compte.")}</p>
              <Field label={tr("Wedding date", "Date du mariage")} hint={days != null && days > 0 ? tr(`${days} days to go`, `Plus que ${days} jours`) : undefined}>
                <input type="date" className="field" value={s.wedding.date} onChange={(e) => update((p) => ({ ...p, wedding: { ...p.wedding, date: e.target.value } }))} />
              </Field>
              <Field label={tr("Where", "Où")}>
                <input className="field" value={s.wedding.place} onChange={(e) => update((p) => ({ ...p, wedding: { ...p.wedding, place: e.target.value } }))} />
              </Field>
            </>
          )}
          {step === 1 && (
            <>
              <h1 className="display text-[32px] leading-tight">{tr("Your traveller packs", "Vos fiches voyageurs")}</h1>
              <p className="mt-2 mb-6 text-ink-3">
                {tr("Where you leave from and which passports you hold. This powers every visa and entry check in the app.", "D'où vous partez et quels passeports vous avez. Cela sert à toutes les vérifications de visa et d'entrée.")}
              </p>
              {s.travellers.map((t, i) => (
                <div key={t.id} className="card mb-4 p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <Avatar name={t.name || "?"} tone={i === 0 ? "clay" : "sage"} size={36} />
                    <p className="text-[17px] font-semibold">{t.name}</p>
                  </div>
                  <TravellerForm compact t={t} tripEnd={tripEnd} onChange={(nt) => update((p) => ({ ...p, travellers: p.travellers.map((x) => (x.id === t.id ? nt : x)) }))} />
                </div>
              ))}
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="display text-[32px] leading-tight">{tr("The trip, roughly", "Le voyage, en gros")}</h1>
              <p className="mt-2 mb-6 text-ink-3">{tr("Starting points only: Discover uses them to sort, and nothing gets hidden.", "Juste des repères : Découvrir s'en sert pour trier, rien n'est masqué.")}</p>
              <div className="card space-y-6 p-5">
                <Field label={tr("Earliest departure", "Départ au plus tôt")} hint={s.trip.start ? fmtDate(s.trip.start, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : undefined}>
                  <input type="date" className="field" value={s.trip.start ?? ""} onChange={(e) => update((p) => ({ ...p, trip: { ...p.trip, start: e.target.value || null } }))} />
                </Field>
                <Range label={tr("Length", "Durée")} min={4} max={28} value={s.trip.nights} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, nights: v } }))} format={(v) => tr(`${v} nights`, `${v} nuits`)} />
                <Range label={tr("Total budget for two", "Budget total à deux")} min={2000} max={30000} step={500} value={s.trip.budget} onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, budget: v } }))} format={(v) => fmtMoney(v, lang)} />
                <div>
                  <span className="label">{tr("Comfort level", "Niveau de confort")}</span>
                  <Segmented
                    full
                    label={tr("Comfort level", "Niveau de confort")}
                    value={s.trip.level}
                    onChange={(v) => update((p) => ({ ...p, trip: { ...p.trip, level: v } }))}
                    options={(["budget", "mid", "luxury"] as const).map((l) => ({ value: l, label: LEVEL_LABEL[l][lang] }))}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="safe-bottom fixed inset-x-0 bottom-0 border-t border-line bg-ivory/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[640px] items-center gap-3 px-5 py-3">
          <button className={cx("btn btn-ghost", step === 0 && "invisible")} onClick={() => setStep(step - 1)}>
            <Icon name="arrowLeft" /> {tr("Back", "Retour")}
          </button>
          <div className="flex-1" />
          {step < 2 ? (
            <button className="btn btn-primary btn-lg" onClick={() => setStep(step + 1)}>
              {tr("Looks right", "C'est bon")} <Icon name="arrowRight" />
            </button>
          ) : (
            <button className="btn btn-accent btn-lg" onClick={finish}>
              {tr("Open our HQ", "Ouvrir notre QG")} <Icon name="arrowRight" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
