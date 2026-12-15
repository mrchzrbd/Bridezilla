"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ALL } from "@/data/destinations";
import { useT } from "@/lib/i18n";
import { dname } from "@/lib/logic";
import { LIVE, SOURCES, fmtDate, photoUrl, type SourceId } from "@/lib/live";
import { Icon } from "@/components/Icon";
import { Photo, cx } from "@/components/ui";

type Check = { id: string; label: { en: string; fr: string }; url: string; source: SourceId };
const CHECKS: Check[] = [
  { id: "forecast", label: { en: "Forecasts", fr: "Prévisions" }, url: "/api/forecast?lat=36.39&lon=25.46", source: "openmeteo" },
  { id: "climate", label: { en: "Recent weather and sea", fr: "Météo récente et mer" }, url: "/api/climate?lat=36.39&lon=25.46&sea=1", source: "openmeteo" },
  { id: "rates", label: { en: "Exchange rates", fr: "Taux de change" }, url: "/api/rates", source: "frankfurter" },
  { id: "visa", label: { en: "Visa rules", fr: "Règles de visa" }, url: "/api/visa?passports=FR,LB&dest=JP", source: "passport" },
  { id: "guide", label: { en: "Guide listings", fr: "Adresses du guide" }, url: "/api/guide?pages=Santorini", source: "wikivoyage" },
  { id: "places", label: { en: "Nearby places", fr: "Lieux à proximité" }, url: "/api/places?lat=36.46&lon=25.38&kind=restaurant&radius=1500", source: "osm" },
];

function useHealth() {
  const [state, setState] = useState<Record<string, { ok: boolean; ms: number } | undefined>>({});
  useEffect(() => {
    CHECKS.forEach(async (c) => {
      const t0 = performance.now();
      let ok = false;
      try {
        ok = (await fetch(c.url)).ok;
      } catch {
        ok = false;
      }
      setState((s) => ({ ...s, [c.id]: { ok, ms: Math.round(performance.now() - t0) } }));
    });
  }, []);
  return state;
}

const STEPS: { key: keyof typeof LIVE.meta; source: SourceId; label: { en: string; fr: string }; count: () => string }[] = [
  { key: "climate", source: "nasa", label: { en: "Climate, 12 months for every place", fr: "Climat, 12 mois pour chaque lieu" }, count: () => `${Object.keys(LIVE.climate).length}/${ALL.length}` },
  { key: "temps", source: "openmeteo", label: { en: "Daytime highs and lows", fr: "Températures max et min" }, count: () => `${Object.keys(LIVE.temps ?? {}).length}/${ALL.length}` },
  { key: "photos", source: "commons", label: { en: "Curated photos", fr: "Photos choisies" }, count: () => `${Object.keys(LIVE.hero).length}/${ALL.length}` },
  { key: "prices", source: "worldbank", label: { en: "Local price levels", fr: "Niveaux de prix locaux" }, count: () => `${Object.keys(LIVE.prices).length}` },
  { key: "visa", source: "passport", label: { en: "Visa dataset version", fr: "Version des visas" }, count: () => (LIVE.visaDate ? LIVE.visaDate : "–") },
  { key: "advisories", source: "diplomatie", label: { en: "Official advice pages checked", fr: "Pages officielles vérifiées" }, count: () => `${Object.values(LIVE.advisories).filter((a) => a.ok).length}/${Object.keys(LIVE.advisories).length || "–"}` },
];

export default function Sources() {
  const { tr, lang } = useT();
  const health = useHealth();
  const [showAll, setShowAll] = useState(false);
  const built = LIVE.meta.generatedAt;
  const photos = ALL.filter((d) => LIVE.hero[d.id]);

  return (
    <div className="mx-auto max-w-4xl space-y-12 pb-16">
      <header className="pt-2">
        <h1 className="display text-[36px] leading-tight md:text-[44px]">{tr("Where our information comes from", "D'où viennent nos informations")}</h1>
        <p className="mt-3 max-w-2xl text-[15.5px] text-ink-2">
          {tr(
            "Every number in the app has a source. Data that changes slowly is refreshed each time the app is updated; data that changes daily is fetched live.",
            "Chaque chiffre de l'app a une source. Ce qui change lentement est rafraîchi à chaque mise à jour de l'app ; ce qui change chaque jour est chargé en direct.",
          )}
        </p>
      </header>

      <section>
        <h2 className="mb-3 text-[18px] font-semibold">{tr("Right now", "En ce moment")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <p className="mb-1 text-[14px] font-semibold">{tr("Live connections", "Connexions en direct")}</p>
            <p className="mb-3 text-[12.5px] text-ink-3">{tr("Tested from your browser as this page opened.", "Testées depuis votre navigateur à l'ouverture de la page.")}</p>
            <ul className="divide-y divide-line">
              {CHECKS.map((c) => {
                const h = health[c.id];
                return (
                  <li key={c.id} className="flex items-center gap-3 py-2 text-[13.5px]">
                    <span className={cx("h-2 w-2 shrink-0 rounded-full", !h ? "bg-sand animate-pulse" : h.ok ? "bg-sage-600" : "bg-clay-500")} />
                    <span className="flex-1">{c.label[lang]}</span>
                    <span className="text-[12px] text-ink-3">{SOURCES[c.source].name}</span>
                    <span className="num w-14 text-right text-[12px] text-ink-3">{h ? (h.ok ? `${h.ms} ms` : tr("down", "en panne")) : "…"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="card p-5">
            <p className="mb-1 text-[14px] font-semibold">{tr("Refreshed with each update", "Rafraîchi à chaque mise à jour")}</p>
            <p className="mb-3 text-[12.5px] text-ink-3">{built ? tr(`Last refresh ${fmtDate(built, "en")}`, `Dernier rafraîchissement le ${fmtDate(built, "fr")}`) : tr("Not refreshed yet", "Pas encore rafraîchi")}</p>
            <ul className="divide-y divide-line">
              {STEPS.map((st) => {
                const m = LIVE.meta[st.key] as { ok: boolean; at: string | null; error?: string; note?: string } | undefined;
                return (
                  <li key={st.key} title={m?.error ?? m?.note} className="flex items-center gap-3 py-2 text-[13.5px]">
                    <span className={cx("h-2 w-2 shrink-0 rounded-full", !m ? "bg-sand" : m.ok ? "bg-sage-600" : "bg-ochre")} />
                    <span className="flex-1">{st.label[lang]}</span>
                    <span className="num text-[12px] text-ink-3">{st.count()}</span>
                    <span className="w-24 text-right text-[12px] text-ink-3">{fmtDate(m?.at, lang) ?? "–"}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[12px] text-ink-3">{tr("Amber means the last refresh failed and the previous data is still in use.", "Ambre : le dernier rafraîchissement a échoué, les données précédentes restent en place.")}</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[18px] font-semibold">{tr("Sources", "Sources")}</h2>
        <div className="card divide-y divide-line">
          {(Object.keys(SOURCES) as SourceId[]).filter((k) => k !== "editorial").map((k) => (
            <a key={k} href={SOURCES[k].url} target="_blank" rel="noreferrer" className="flex items-center gap-4 px-5 py-3.5 hover:bg-linen/60">
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold">{SOURCES[k].name}</p>
                <p className="text-[13px] text-ink-3">{SOURCES[k].what[lang]}</p>
              </div>
              <span className="hidden text-[12px] text-ink-3 sm:block">{SOURCES[k].licence}</span>
              <Icon name="external" size={15} className="shrink-0 text-ink-3" />
            </a>
          ))}
        </div>
      </section>

      <section id="method" className="scroll-mt-24">
        <h2 className="mb-3 text-[18px] font-semibold">{tr("How we decide", "Comment on décide")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Method
            title={tr("Is it a good month?", "Est-ce un bon mois ?")}
            body={tr(
              "We start from what travel guides say (storms, crowds, closures), then check it against 25 years of NASA climate averages. A month the guides call ideal but that averages heavy rain or strong heat is lowered to “fine”. The data can lower a rating, never raise one past the guides.",
              "On part de l'avis des guides (tempêtes, foule, fermetures), puis on le vérifie avec 25 ans de moyennes climatiques de la NASA. Un mois « idéal » pour les guides mais très pluvieux ou très chaud passe à « correct ». Les données peuvent baisser une note, jamais la monter au-delà des guides.",
            )}
          />
          <Method
            title={tr("The fit score", "Le score")}
            body={tr(
              "Starts at 50. Adds or removes points for the month, what fits the budget, trip length against distance, and the moods you pick. Once you two have swiped, your shared taste counts too, plus each other's yes, must-haves and never-agains. Tap any score to see each line.",
              "Part de 50. Ajoute ou retire des points pour le mois, ce qui tient dans le budget, la durée face à la distance et les ambiances choisies. Une fois que vous avez swipé, vos goûts communs comptent aussi, comme les oui de l'autre, les indispensables et les « jamais ». Touchez un score pour voir chaque ligne.",
            )}
          />
          <Method
            title={tr("Prices", "Les prix")}
            body={tr(
              "Daily costs and fares are our planning ranges for a couple, set from typical double-room rates and economy fares from Paris. World Bank price levels show how far a euro goes locally; “Your money there” multiplies Paris reference prices by that level, and the fast-food menu follows The Economist's Big Mac index (July 2026). Plugs, tap water, tipping, driving side and emergency numbers were checked by hand on 15 December 2026; hotel photos come from each hotel's own website when the guide has none. They are not quotes: each destination links to live searches with your dates.",
              "Les coûts par jour et les vols sont nos fourchettes pour un couple, établies à partir des prix habituels d'une chambre double et des tarifs éco depuis Paris. Les niveaux de prix de la Banque mondiale montrent ce que vaut un euro sur place ; « Votre argent là-bas » multiplie des prix de référence parisiens par ce niveau, et le menu fast-food suit l'indice Big Mac de The Economist (juillet 2026). Prises, eau du robinet, pourboires, sens de conduite et numéros d'urgence ont été vérifiés à la main le 15 décembre 2026 ; les photos d'hôtels viennent du site de chaque hôtel quand le guide n'en a pas. Ce ne sont pas des devis : chaque destination renvoie vers des recherches en direct à vos dates.",
            )}
          />
          <Method
            title={tr("Visas", "Les visas")}
            body={tr(
              "Checked for both passports with the open Passport Index dataset, and linked to France Diplomatie for each country. A visa never lowers a score or hides a place: it is shown so you can plan for it.",
              "Vérifiés pour les deux passeports avec le jeu de données ouvert Passport Index, avec un lien vers France Diplomatie pour chaque pays. Un visa ne baisse jamais un score et ne cache jamais un lieu : il est affiché pour s'organiser.",
            )}
          />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-[18px] font-semibold">{tr("Photo credits", "Crédits photo")}</h2>
          <p className="text-[12.5px] text-ink-3">{tr(`${photos.length} places, one hand-checked photo each, chosen by Wikidata editors for the place`, `${photos.length} lieux, une photo vérifiée à la main pour chacun, celle que Wikidata retient pour le lieu`)}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {(showAll ? photos : photos.slice(0, 12)).map((d) => {
            const p = LIVE.hero[d.id];
            return (
              <a key={d.id} href={p.p} target="_blank" rel="noreferrer" className="group block">
                <Photo src={photoUrl(p, 330)} alt={p.c || dname(d, lang)} className="aspect-[4/3] rounded-[10px]" />
                <p className="mt-1.5 truncate text-[12.5px] font-medium">{dname(d, lang)}</p>
                <p className="truncate text-[11.5px] text-ink-3">{p.a} · {p.l}</p>
              </a>
            );
          })}
        </div>
        {photos.length > 12 && !showAll && (
          <button className="btn btn-secondary btn-sm mt-4" onClick={() => setShowAll(true)}>
            {tr(`Show all ${photos.length}`, `Voir les ${photos.length}`)}
          </button>
        )}
        {!photos.length && <p className="text-[13.5px] text-ink-3">{tr("Photos load live from Wikipedia until the next refresh.", "Les photos viennent de Wikipédia en direct jusqu'au prochain rafraîchissement.")}</p>}
      </section>

      <p className="text-[12.5px] text-ink-3">
        {tr("Spotted something wrong? Every block links to its source, so you can check it.", "Une erreur ? Chaque bloc renvoie à sa source pour vérifier.")}{" "}
        <Link href="/guides" className="font-medium text-sage-700 underline">{tr("Guides", "Guides")}</Link>
      </p>
    </div>
  );
}

function Method({ title, body }: { title: string; body: string }) {
  return (
    <div className="card p-5">
      <p className="mb-1.5 text-[14.5px] font-semibold">{title}</p>
      <p className="text-[13.5px] leading-relaxed text-ink-2">{body}</p>
    </div>
  );
}
