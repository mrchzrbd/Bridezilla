"use client";

import { useMemo, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { uid } from "@/lib/model";
import { experienceLinks } from "@/lib/links";
import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui";
import { useTripDates } from "./decide";
import { sunTimes } from "./money";

interface Idea { k: string; emoji: string; en: string; fr: string; q: string; ok: (d: Destination) => boolean }

const V = (d: Destination, k: keyof Destination["vibes"]) => d.vibes[k] ?? 0;
const BALLOONS = new Set(["istanbul", "egypt", "kenya", "tanzania", "marrakech", "sahara", "rajasthan", "new-zealand", "angkor", "provence", "tuscany"]);

const IDEAS: Idea[] = [
  { k: "sunset", emoji: "⛵", en: "Sunset cruise for two", fr: "Croisière au coucher du soleil", q: "sunset cruise", ok: (d) => V(d, "beach") >= 3 },
  { k: "spa", emoji: "💆", en: "Couples massage", fr: "Massage en duo", q: "couples massage", ok: () => true },
  { k: "dinner", emoji: "🕯️", en: "Private dinner with a view", fr: "Dîner privé avec vue", q: "private romantic dinner", ok: () => true },
  { k: "balloon", emoji: "🎈", en: "Hot-air balloon at sunrise", fr: "Montgolfière au lever du soleil", q: "hot air balloon", ok: (d) => BALLOONS.has(d.id) },
  { k: "snorkel", emoji: "🐠", en: "Snorkelling or diving trip", fr: "Sortie snorkeling ou plongée", q: "snorkeling tour", ok: (d) => V(d, "beach") >= 4 },
  { k: "safari", emoji: "🦁", en: "Private game drive", fr: "Safari privé", q: "private safari", ok: (d) => V(d, "wildlife") >= 4 },
  { k: "cooking", emoji: "🍝", en: "Cooking class together", fr: "Cours de cuisine à deux", q: "cooking class", ok: (d) => V(d, "food") >= 3 },
  { k: "wine", emoji: "🍷", en: "Wine tasting", fr: "Dégustation de vins", q: "wine tasting", ok: (d) => V(d, "food") >= 4 && ["Mediterranean", "Western Europe", "Alps", "Africa & Middle East", "Americas", "Pacific"].includes(d.region) },
  { k: "heli", emoji: "🚁", en: "Helicopter flight", fr: "Vol en hélicoptère", q: "helicopter tour", ok: (d) => V(d, "mountain") >= 4 || V(d, "remote") >= 4 },
  { k: "hike", emoji: "🌄", en: "Sunrise hike", fr: "Randonnée au lever du soleil", q: "sunrise hike", ok: (d) => V(d, "mountain") >= 3 || V(d, "adventure") >= 3 },
  { k: "stars", emoji: "✨", en: "Stargazing night", fr: "Nuit sous les étoiles", q: "stargazing", ok: (d) => V(d, "remote") >= 3 },
  { k: "food", emoji: "🥢", en: "Street-food tour", fr: "Tour street-food", q: "food tour", ok: (d) => V(d, "city") >= 3 && V(d, "food") >= 3 },
  { k: "photo", emoji: "📸", en: "Couple photoshoot", fr: "Séance photo en couple", q: "couple photoshoot", ok: () => true },
];

/** The romantic layer: golden hour, bookable couple experiences, and a ready message that gets hotels to spoil you. */
export function Romance({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s, update, me, toast } = useStore();
  const { start, end, month } = useTripDates();
  const parisOffset = month >= 4 && month <= 10 ? 2 : 1;
  const sun = sunTimes(d.lat, d.lon, month, parisOffset + d.timeDiff);
  const golden = sun.set ? (() => { const [h, m] = sun.set!.split(":").map(Number); const t = h * 60 + m - 60; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; })() : null;
  const ideas = useMemo(() => IDEAS.filter((i) => i.ok(d)), [d]);
  const names = s.travellers.map((t) => t.name).join(" & ");
  const [msgLang, setMsgLang] = useState<"en" | "fr">(d.countryCode === "FR" || ["GP", "MQ", "RE", "PF", "MA", "MG", "SC", "MU"].includes(d.countryCode) ? "fr" : "en");
  const fmtD = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(msgLang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const wedding = s.wedding?.date ? fmtD(s.wedding.date) : "";
  const letter =
    msgLang === "fr"
      ? `Bonjour,\n\nNous avons réservé chez vous${start && end ? ` du ${fmtD(start)} au ${fmtD(end)}` : ""} pour notre voyage de noces : nous nous marions le ${wedding}. Pourriez-vous le noter sur notre réservation ? Une chambre calme avec vue, ou toute petite attention, rendrait ce séjour encore plus spécial.\n\nMerci beaucoup,\n${names}`
      : `Hello,\n\nWe have booked with you${start && end ? ` from ${fmtD(start)} to ${fmtD(end)}` : ""} for our honeymoon: we get married on ${wedding}. Could you please note it on our booking? A quiet room with a view, or any small touch, would make our stay even more special.\n\nThank you so much,\n${names}`;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the text stays selectable */
    }
  };
  const saved = (i: Idea) => s.items.some((x) => x.destId === d.id && x.title === (lang === "fr" ? i.fr : i.en));
  const save = (i: Idea) => {
    if (!me || saved(i)) return;
    const title = lang === "fr" ? i.fr : i.en;
    update((p) => ({ ...p, items: [...p.items, { id: uid(), kind: "activity", title, status: "idea", destId: d.id, link: experienceLinks(i.q, d).getyourguide, likes: [me.id], createdBy: me.id, updatedAt: new Date().toISOString() }] }), { en: `liked "${i.en}"`, fr: `aime « ${i.fr} »` });
    toast({ text: tr("Saved to your trip ideas", "Gardé dans les idées du voyage"), tone: "success" });
  };

  return (
    <div className="space-y-6">
      {sun.set && (
        <div className="bg-grain-clay relative overflow-hidden rounded-[22px] p-6 text-white md:p-8">
          <div className="absolute -right-10 -bottom-16 size-56 rounded-full bg-gradient-to-t from-[#ffb36b] to-[#ffdf9e] opacity-80 blur-[2px]" aria-hidden />
          <p className="relative text-[13px] font-semibold tracking-wide uppercase opacity-75">{tr("Golden hour, your month", "L'heure dorée, à votre mois")}</p>
          <p className="display num relative mt-1 text-[44px] leading-none md:text-[56px]">{golden} → {sun.set}</p>
          <p className="relative mt-2 max-w-md text-[14.5px] opacity-90">{tr(`Sun up at ${sun.rise}. Book dinners, cruises and the photoshoot around that light.`, `Lever du soleil à ${sun.rise}. Calez dîners, croisières et séance photo sur cette lumière.`)}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {ideas.map((i) => {
          const L = experienceLinks(i.q, d);
          return (
            <div key={i.k} className="flex flex-col rounded-[18px] border border-line bg-white p-4">
              <div className="flex items-start justify-between">
                <span className="text-[30px] leading-none">{i.emoji}</span>
                {me && (
                  <button onClick={() => save(i)} className={cx("grid size-7 place-items-center rounded-full", saved(i) ? "bg-clay-500 text-white" : "bg-linen text-ink-2 hover:bg-sand")} aria-label={tr("Save", "Garder")}>
                    <Icon name={saved(i) ? "check" : "heart"} size={13} />
                  </button>
                )}
              </div>
              <p className="mt-3 flex-1 text-[14.5px] leading-snug font-semibold">{lang === "fr" ? i.fr : i.en}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                <a href={L.getyourguide} target="_blank" rel="noreferrer" className="rounded-full bg-ink px-2.5 py-1 text-[11.5px] font-semibold text-ivory">GetYourGuide</a>
                <a href={L.viator} target="_blank" rel="noreferrer" className="rounded-full bg-linen px-2.5 py-1 text-[11.5px] font-semibold text-ink-2">Viator</a>
                <a href={L.tiktok} target="_blank" rel="noreferrer" className="rounded-full bg-linen px-2.5 py-1 text-[11.5px] font-semibold text-ink-2">TikTok</a>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="rounded-[18px] bg-sage-50 p-5">
          <p className="text-[15px] font-semibold">{tr("Get spoiled: tell them", "Se faire chouchouter : prévenez")}</p>
          <ul className="mt-2 space-y-1.5 text-[13.5px] text-ink-2">
            <li>• {tr("Email the hotel a week before: honeymooners often get an upgrade, fizz or a decorated room.", "Écrivez à l'hôtel une semaine avant : les jeunes mariés ont souvent un surclassement, des bulles ou une chambre décorée.")}</li>
            <li>• {tr("Many resorts ask for proof within 6 to 12 months of the wedding: keep a photo of the certificate.", "Beaucoup de resorts demandent une preuve dans les 6 à 12 mois après le mariage : gardez une photo de l'acte.")}</li>
            <li>• {tr("Say it at check-in and when booking restaurants.", "Dites-le au check-in et en réservant les restaurants.")}</li>
          </ul>
        </div>
        <div className="rounded-[18px] border border-line bg-white p-5">
          <div className="mb-2 flex items-center gap-2">
            <p className="flex-1 text-[15px] font-semibold">{tr("Your message to the hotel", "Votre message à l'hôtel")}</p>
            <div className="flex rounded-full bg-linen p-0.5 text-[12px] font-semibold">
              {(["en", "fr"] as const).map((l) => (
                <button key={l} onClick={() => setMsgLang(l)} className={cx("rounded-full px-2.5 py-0.5", msgLang === l && "bg-white shadow-[var(--shadow-1)]")}>{l.toUpperCase()}</button>
              ))}
            </div>
          </div>
          <pre className="max-h-48 overflow-auto rounded-[12px] bg-linen/60 p-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-ink-2 select-all">{letter}</pre>
          <button className="btn btn-secondary btn-sm mt-3" onClick={copy}><Icon name={copied ? "check" : "file"} size={15} /> {copied ? tr("Copied", "Copié") : tr("Copy the message", "Copier le message")}</button>
        </div>
      </div>
    </div>
  );
}
