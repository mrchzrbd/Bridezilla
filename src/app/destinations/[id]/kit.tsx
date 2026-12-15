"use client";

import { useEffect, useMemo, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/live";
import { monthClimate } from "@/lib/live";
import { useT } from "@/lib/i18n";
import { uid } from "@/lib/model";
import { FRENCH_OK, knowhow } from "@/data/knowhow";
import { ALTITUDE, KIT, LANGS, MALARIA_HERE, PHRASE_LABEL, type Malaria, type PhraseKey } from "@/data/travelkit";
import { Icon, type IconName } from "@/components/Icon";
import { cx } from "@/components/ui";
import { useTripDates } from "./decide";

/* ================================================================== phrasebook */

function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  return voices;
}

/** Tap a phrase to hear it in the phone's own voice for that language; flip cards to practise. */
export function Phrasebook({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const kit = KIT[d.countryCode];
  const L = kit ? LANGS[kit.lang] : null;
  const voices = useVoices();
  const [playing, setPlaying] = useState<string | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  if (!kit || !L) return null;
  const entries = Object.entries(L.phrases) as [PhraseKey, [string, string?]][];
  const base = L.tag.split("-")[0];
  const voice = voices.find((v) => v.lang.replace("_", "-") === L.tag) ?? voices.find((v) => v.lang.toLowerCase().startsWith(base));
  const say = (k: string, text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.split(" / ")[0].replace(/\(.*?\)/g, ""));
    u.lang = L.tag;
    if (voice) u.voice = voice;
    u.rate = 0.85;
    u.onend = () => setPlaying(null);
    setPlaying(k);
    window.speechSynthesis.speak(u);
  };

  if (!entries.length) {
    return (
      <div className="rounded-[18px] bg-sage-50 p-5 text-[14.5px]">
        {kit.lang === "fr" ? tr("French is spoken here: no phrasebook needed.", "On parle français ici : pas besoin de guide de conversation.") : tr("English is spoken everywhere here.", "On parle anglais partout ici.")}
      </div>
    );
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-ivory">{L.name[lang]}</span>
        {kit.also && <span className="rounded-full bg-linen px-3 py-1.5 text-[13px] font-medium">{tr("Also spoken:", "Aussi parlé :")} {LANGS[kit.also]?.name[lang] ?? kit.also}</span>}
        <span className="flex-1" />
        <button className="chip" aria-pressed={quiz} onClick={() => { setQuiz((q) => !q); setFlipped(new Set()); }}>
          <Icon name="sparkle" size={14} /> {quiz ? tr("Show all", "Tout afficher") : tr("Practise together", "S'entraîner à deux")}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
        {entries.map(([k, [text, pron]]) => {
          const hidden = quiz && !flipped.has(k);
          return (
            <button
              key={k}
              onClick={() => (hidden ? setFlipped((f) => new Set(f).add(k)) : say(k, text))}
              className={cx("group relative flex min-h-[104px] flex-col justify-between rounded-[16px] border p-3.5 text-left transition-[transform,background] duration-300 active:scale-[0.98]", hidden ? "border-transparent bg-ink text-ivory" : "border-line bg-white hover:bg-linen/50", k === "honeymoon" && !hidden && "bg-clay-50")}
              style={{ perspective: 600 }}
            >
              <span className={cx("pr-8 text-[12px] font-medium", hidden ? "text-ivory/60" : "text-ink-3")}>{PHRASE_LABEL[k][lang]}</span>
              {hidden ? (
                <span className="text-[13px] font-semibold">{tr("Say it, then tap", "Dites-le, puis touchez")}</span>
              ) : (
                <span>
                  <span className="block text-[17px] leading-snug font-semibold" lang={L.tag}>{text}</span>
                  {pron && <span className="mt-0.5 block text-[12.5px] text-ink-3 italic">{pron}</span>}
                </span>
              )}
              {!hidden && (
                <span className={cx("absolute top-3 right-3 grid size-7 place-items-center rounded-full", playing === k ? "bg-clay-500 text-white" : "bg-linen text-ink-2 group-hover:bg-sand")}>
                  <Icon name="play" size={12} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11.5px] text-ink-3">
        {voice ? tr("Tap a card to hear it, spoken by your phone.", "Touchez une carte pour l'entendre, lue par votre téléphone.") : tr("Your device has no voice for this language: the pronunciation is written under each phrase.", "Votre appareil n'a pas de voix pour cette langue : la prononciation est écrite sous chaque phrase.")}
      </p>
    </div>
  );
}

/* ================================================================== before you go */

const MAL: Record<Malaria, { en: string; fr: string; tone: string }> = {
  none: { en: "No malaria", fr: "Pas de paludisme", tone: "bg-sage-100 text-sage-800" },
  rare: { en: "Malaria: very low risk", fr: "Paludisme : risque très faible", tone: "bg-sage-100 text-sage-800" },
  areas: { en: "Malaria in some areas", fr: "Paludisme dans certaines zones", tone: "bg-ochre-50 text-[#5d4310]" },
  yes: { en: "Malaria: take tablets", fr: "Paludisme : traitement préventif", tone: "bg-clay-100 text-clay-800" },
};

const SHOT_FR: Record<string, string> = { "Hepatitis A": "Hépatite A", Typhoid: "Typhoïde" };

/** Health, phone data, money, getting around and what to wear: the ten tabs a couple would otherwise open. */
export function BeforeYouGo({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { start } = useTripDates();
  const kit = KIT[d.countryCode];
  const k = knowhow(d.countryCode);
  if (!kit) return null;
  const mal = MALARIA_HERE[d.id] ?? kit.malaria;
  const clinicBy = start ? new Date(new Date(start + "T12:00").getTime() - 56 * 86400000).toISOString().slice(0, 10) : null;
  const alt = ALTITUDE[d.id];
  const plugsOk = k ? k.plugs.split(/,\s*/).every((p) => FRENCH_OK.has(p)) : true;
  const PAY = {
    card: { en: "Cards work almost everywhere. Pay in the local currency, never in euros.", fr: "La carte passe presque partout. Payez en monnaie locale, jamais en euros." },
    mixed: { en: "Cards in hotels and restaurants, cash for markets, taxis and tips. Use bank ATMs.", fr: "Carte à l'hôtel et au restaurant, espèces pour les marchés, taxis et pourboires. Retirez aux distributeurs des banques." },
    cash: { en: "Mostly cash. Withdraw at bank ATMs and keep small notes.", fr: "Surtout des espèces. Retirez aux distributeurs des banques et gardez des petites coupures." },
  }[kit.pay];
  const ROAM = {
    eu: { en: "Your French mobile plan works here at home prices (EU roaming).", fr: "Votre forfait français marche ici comme en France (itinérance UE)." },
    dom: { en: "Most French plans include the overseas departments: check yours.", fr: "La plupart des forfaits français incluent les DOM : vérifiez le vôtre." },
    no: { en: "Roaming is expensive here: install a travel eSIM before you fly.", fr: "L'itinérance coûte cher ici : installez une eSIM de voyage avant de partir." },
  }[kit.roam];
  const cards: { icon: IconName; title: string; body: React.ReactNode; tone?: string }[] = [
    {
      icon: "shield",
      title: tr("Health", "Santé"),
      tone: "md:row-span-2",
      body: (
        <div className="space-y-2.5">
          <span className={cx("inline-block rounded-full px-2.5 py-1 text-[12.5px] font-semibold", MAL[mal].tone)}>{MAL[mal][lang]}</span>
          <ul className="space-y-1.5 text-[13.5px] text-ink-2">
            {kit.dengue && <li>🦟 {tr("Dengue mosquitoes bite by day: strong repellent (DEET 30-50 %).", "Les moustiques de la dengue piquent le jour : répulsif fort (DEET 30-50 %).")}</li>}
            {kit.yf === "rec" && <li>💉 {tr("Yellow fever vaccine recommended.", "Vaccin fièvre jaune recommandé.")}</li>}
            {kit.yf === "areas" && <li>💉 {tr("Yellow fever vaccine only for jungle areas.", "Vaccin fièvre jaune seulement pour les zones de jungle.")}</li>}
            {kit.shots?.length ? <li>💉 {tr("Ask about:", "Demandez :")} {kit.shots.map((s) => (lang === "fr" ? SHOT_FR[s] ?? s : s)).join(", ")}</li> : <li>💉 {tr("Usual vaccines up to date is enough.", "Vaccins habituels à jour : c'est suffisant.")}</li>}
            {k && <li>🚰 {k.water === "yes" ? tr("Tap water is fine.", "L'eau du robinet est potable.") : k.water === "mostly" ? tr("Tap water is usually fine; bottled in small places.", "Eau du robinet souvent potable ; en bouteille dans les petits endroits.") : tr("Drink bottled or filtered water, no ice in street stalls.", "Eau en bouteille ou filtrée, pas de glaçons dans la rue.")}</li>}
            {alt && alt > 2500 && <li>⛰️ {tr(`At ${alt.toLocaleString("en")} m: take the first day slowly, altitude sickness is common.`, `À ${alt.toLocaleString("fr")} m : premier jour tranquille, le mal de l'altitude est fréquent.`)}</li>}
          </ul>
          {clinicBy && (mal !== "none" || kit.shots?.length || kit.yf) && (
            <p className="rounded-[12px] bg-linen px-3 py-2 text-[13px] font-medium">{tr(`See a travel clinic by ${fmtDate(clinicBy, "en")}.`, `Consultez un centre de vaccinations internationales avant le ${fmtDate(clinicBy, "fr")}.`)}</p>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <a className="chip !h-8 !text-[12.5px]" href={`https://wwwnc.cdc.gov/travel/destinations/traveler/none/${kit.cdc}`} target="_blank" rel="noreferrer">CDC <Icon name="external" size={12} /></a>
            <a className="chip !h-8 !text-[12.5px]" href="https://www.pasteur.fr/fr/centre-medical/fiches-pays" target="_blank" rel="noreferrer">Institut Pasteur <Icon name="external" size={12} /></a>
          </div>
        </div>
      ),
    },
    {
      icon: "wallet",
      title: tr("Cards or cash", "Carte ou espèces"),
      body: <p className="text-[13.5px] text-ink-2">{PAY[lang]}</p>,
    },
    {
      icon: "globe",
      title: tr("Phone & data", "Téléphone et data"),
      body: (
        <div>
          <p className="text-[13.5px] text-ink-2">{ROAM[lang]}</p>
          {kit.roam !== "eu" && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[["Airalo", "https://www.airalo.com/"], ["Holafly", "https://esim.holafly.com/"], ["Ubigi", "https://cellulardata.ubigi.com/"]].map(([n, u]) => (
                <a key={n} className="chip !h-8 !text-[12.5px]" href={u} target="_blank" rel="noreferrer">{n} <Icon name="external" size={12} /></a>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      icon: "car",
      title: tr("Getting around", "Se déplacer"),
      body: (
        <div>
          <div className="flex flex-wrap gap-1.5">{kit.rides.map((r) => <span key={r} className="rounded-full bg-linen px-2.5 py-1 text-[12.5px] font-medium">{r}</span>)}</div>
          <p className="mt-2 text-[12.5px] text-ink-3">
            {k?.left ? tr("They drive on the left. ", "On roule à gauche. ") : ""}
            {kit.idp ? tr("Driving needs an international permit (free from ANTS, allow weeks).", "Conduire demande un permis international (gratuit sur l'ANTS, prévoir des semaines).") : ""}
          </p>
        </div>
      ),
    },
    {
      icon: "sparkle",
      title: tr("What to wear", "Comment s'habiller"),
      body: (
        <p className="text-[13.5px] text-ink-2">
          {kit.modest
            ? tr("Shoulders and knees covered in temples, mosques and churches; a light scarf in the bag does it.", "Épaules et genoux couverts dans les temples, mosquées et églises ; un foulard léger dans le sac suffit.")
            : tr("Relaxed: beachwear stays at the beach, smart-casual for nice dinners.", "Décontracté : la tenue de plage reste à la plage, chic décontracté pour les beaux dîners.")}
          {k && !plugsOk && <span className="mt-1.5 block font-medium text-clay-700">🔌 {tr(`Plugs type ${k.plugs}: bring an adapter.`, `Prises de type ${k.plugs} : prenez un adaptateur.`)}</span>}
        </p>
      ),
    },
  ];
  return (
    <div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <div key={c.title} className={cx("card p-4", c.tone)}>
            <p className="mb-2 flex items-center gap-2 text-[14.5px] font-semibold"><Icon name={c.icon} size={17} className="text-sage-600" /> {c.title}</p>
            {c.body}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11.5px] text-ink-3">{tr("Checked by hand on 15 December 2026 from CDC, Institut Pasteur, IEC and national sources. Health lines are a starting point for your doctor, not advice.", "Vérifié à la main le 15 décembre 2026 (CDC, Institut Pasteur, IEC, sources nationales). La santé est un point de départ pour votre médecin, pas un avis médical.")}</p>
    </div>
  );
}

/* ================================================================== packing */

type Row = { g: "Documents" | "Tech" | "Health" | "Clothes" | "Extras"; en: string; fr: string; why: { en: string; fr: string } };

/** A packing list written for this place and month: weather, plugs, health, activities. */
export function SmartPacking({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s, update, toast } = useStore();
  const { month } = useTripDates();
  const mc = monthClimate(d, month);
  const kit = KIT[d.countryCode];
  const k = knowhow(d.countryCode);
  const v = d.vibes;
  const rows = useMemo(() => {
    const r: Row[] = [];
    const add = (g: Row["g"], en: string, fr: string, why: [string, string]) => r.push({ g, en, fr, why: { en: why[0], fr: why[1] } });
    add("Documents", "Passports (6 months left after return)", "Passeports (valides 6 mois après le retour)", ["Most countries ask for it", "Exigé par beaucoup de pays"]);
    add("Documents", "Photo of the marriage certificate", "Photo de l'acte de mariage", ["Hotels give honeymoon perks on proof", "Les hôtels offrent des attentions sur preuve"]);
    add("Documents", "Travel insurance details", "Attestation d'assurance voyage", ["Check what your bank card covers", "Vérifiez ce que couvre votre carte bancaire"]);
    if (kit?.idp) add("Documents", "International driving permit", "Permis international", ["Needed to rent a car here", "Nécessaire pour louer une voiture ici"]);
    if (k && !k.plugs.split(/,\s*/).every((p) => FRENCH_OK.has(p))) add("Tech", `Plug adapter type ${k.plugs}`, `Adaptateur prise type ${k.plugs}`, [`French plugs don't fit (${k.volts} V)`, `Les prises françaises n'entrent pas (${k.volts} V)`]);
    if (mc && mc.hi >= 24) add("Clothes", "Linen and light cotton", "Lin et coton léger", [`${Math.round(mc.hi)}° in the day`, `${Math.round(mc.hi)}° en journée`]);
    if (mc && mc.lo <= 14) add("Clothes", "A warm layer for the evenings", "Une couche chaude pour le soir", [`Down to ${Math.round(mc.lo)}° at night`, `Jusqu'à ${Math.round(mc.lo)}° la nuit`]);
    if (mc && mc.lo <= 4) add("Clothes", "Proper winter coat, hat and gloves", "Vraie doudoune, bonnet et gants", [`${Math.round(mc.lo)}° at night`, `${Math.round(mc.lo)}° la nuit`]);
    if (mc && mc.rain >= 100) add("Clothes", "Light rain jacket", "Veste de pluie légère", [`${Math.round(mc.rain)} mm of rain that month`, `${Math.round(mc.rain)} mm de pluie ce mois-là`]);
    if ((v.beach ?? 0) >= 3) {
      add("Clothes", "Swimwear × 2 each", "Maillots × 2 chacun", ["Beach days", "Jours de plage"]);
      add("Health", "Reef-safe sunscreen SPF 50", "Crème solaire SPF 50 sans danger pour les récifs", ["Several places ban the others", "Plusieurs endroits interdisent les autres"]);
      add("Extras", "Snorkel masks", "Masques de snorkeling", ["Rented ones rarely fit", "Ceux de location vont rarement"]);
    }
    if (mc && mc.hi >= 26 && (v.beach ?? 0) < 3) add("Health", "Sunscreen SPF 50 and a hat", "Crème SPF 50 et chapeau", ["Strong sun", "Soleil fort"]);
    if ((v.mountain ?? 0) >= 3 || (v.adventure ?? 0) >= 4) add("Clothes", "Broken-in hiking shoes", "Chaussures de rando déjà faites", ["Trails", "Sentiers"]);
    if ((v.wildlife ?? 0) >= 3) {
      add("Clothes", "Khaki and neutral colours", "Kaki et couleurs neutres", ["Animals mind bright colours", "Les animaux fuient les couleurs vives"]);
      add("Extras", "Binoculars", "Jumelles", ["Game drives", "Safaris"]);
    }
    if (kit?.dengue || (kit && (MALARIA_HERE[d.id] ?? kit.malaria) !== "none")) add("Health", "Repellent DEET 30-50 %", "Répulsif DEET 30-50 %", ["Mosquitoes carry disease here", "Les moustiques transmettent des maladies ici"]);
    if (kit?.modest) add("Clothes", "A light scarf or shawl", "Un foulard ou châle léger", ["For temples and mosques", "Pour temples et mosquées"]);
    if (k?.water === "no") add("Health", "Filter bottle and stomach remedies", "Gourde filtrante et médicaments pour l'estomac", ["Tap water isn't safe", "L'eau du robinet n'est pas sûre"]);
    if (kit?.pay === "cash") add("Extras", "Money belt and small notes", "Ceinture porte-billets et petites coupures", ["Cash country", "Pays du liquide"]);
    if (Math.abs(d.timeDiff) >= 5) add("Extras", "Eye masks and earplugs", "Masques de nuit et bouchons", [`${Math.abs(d.timeDiff)} h of jet lag`, `${Math.abs(d.timeDiff)} h de décalage`]);
    if (d.flightHours >= 8) add("Extras", "Compression socks for the flight", "Chaussettes de contention pour le vol", [`${d.flightHours} h door to door`, `${d.flightHours} h porte à porte`]);
    add("Clothes", "One dressy outfit each", "Une tenue habillée chacun", ["For the big dinner", "Pour le grand dîner"]);
    return r;
  }, [d, mc, kit, k, v]);
  const have = (r: Row) => s.packing.some((p) => p.label === (lang === "fr" ? r.fr : r.en));
  const addAll = () => {
    const todo = rows.filter((r) => !have(r));
    if (!todo.length) return;
    update((p) => ({ ...p, packing: [...p.packing, ...todo.map((r) => ({ id: uid(), label: lang === "fr" ? r.fr : r.en, group: r.g, who: "both", done: false }))] }), { en: `packed for ${d.name}`, fr: `a préparé la valise pour ${d.name}` });
    toast({ text: tr(`${todo.length} items added to your packing list`, `${todo.length} affaires ajoutées à la valise`), tone: "success", action: { label: tr("Open", "Ouvrir"), run: () => (location.href = "/plan?tab=packing") } });
  };
  const toggle = (r: Row) => {
    const label = lang === "fr" ? r.fr : r.en;
    update((p) => ({ ...p, packing: have(r) ? p.packing.filter((x) => x.label !== label) : [...p.packing, { id: uid(), label, group: r.g, who: "both", done: false }] }));
  };
  const groups = [...new Set(rows.map((r) => r.g))];
  const GL: Record<Row["g"], { en: string; fr: string; icon: IconName }> = {
    Documents: { en: "Papers", fr: "Papiers", icon: "passport" },
    Tech: { en: "Tech", fr: "Tech", icon: "layers" },
    Health: { en: "Health", fr: "Santé", icon: "shield" },
    Clothes: { en: "Clothes", fr: "Vêtements", icon: "suitcase" },
    Extras: { en: "Extras", fr: "Extras", icon: "sparkle" },
  };
  const count = rows.filter(have).length;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-[13.5px] text-ink-2">{tr(`Written for ${d.name} in your month: ${rows.length} things, each with the reason.`, `Écrite pour ${d.name} à votre mois : ${rows.length} affaires, chacune avec sa raison.`)}</p>
        <span className="flex-1" />
        <span className="num text-[13px] font-semibold text-ink-3">{count}/{rows.length} {tr("in your list", "dans votre valise")}</span>
        <button className="btn btn-primary btn-sm" onClick={addAll} disabled={count === rows.length}><Icon name="suitcase" size={15} /> {tr("Add all to our packing list", "Tout ajouter à la valise")}</button>
      </div>
      <div className="columns-1 gap-3 md:columns-2 xl:columns-3">
        {groups.map((g) => (
          <div key={g} className="card mb-3 break-inside-avoid p-4">
            <p className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold"><Icon name={GL[g].icon} size={15} className="text-sage-600" /> {GL[g][lang]}</p>
            <ul className="space-y-1.5">
              {rows.filter((r) => r.g === g).map((r) => (
                <li key={r.en}>
                  <button onClick={() => toggle(r)} className="flex w-full items-start gap-2.5 text-left">
                    <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] border-2 transition-colors", have(r) ? "border-sage-600 bg-sage-600 text-white" : "border-line")}>{have(r) && <Icon name="check" size={12} />}</span>
                    <span>
                      <span className="block text-[14px] leading-snug font-medium">{lang === "fr" ? r.fr : r.en}</span>
                      <span className="block text-[12px] text-ink-3">{r.why[lang]}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
