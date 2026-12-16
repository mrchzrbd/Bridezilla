"use client";

import { useState } from "react";
import type { Destination } from "@/data/types";
import { useT } from "@/lib/i18n";
import { useFetch } from "@/lib/useFetch";
import { Icon, type IconName } from "@/components/Icon";
import { Empty, Skeleton, cx } from "@/components/ui";

const META: Record<string, { icon: IconName; en: string; fr: string; tone: string }> = {
  Understand: { icon: "book", en: "The place in a nutshell", fr: "Le pays en bref", tone: "bg-white" },
  "Get in": { icon: "plane", en: "Getting in", fr: "Y entrer", tone: "bg-white" },
  "Get around": { icon: "car", en: "Getting around", fr: "Se déplacer", tone: "bg-white" },
  Talk: { icon: "languages", en: "Language", fr: "Langue", tone: "bg-white" },
  "Stay safe": { icon: "shield", en: "Staying safe", fr: "Sécurité", tone: "bg-white" },
  "Stay healthy": { icon: "drop", en: "Health", fr: "Santé", tone: "bg-white" },
  Respect: { icon: "users", en: "Customs and manners", fr: "Usages et politesse", tone: "bg-white" },
  Connect: { icon: "globe", en: "Phone and internet", fr: "Téléphone et internet", tone: "bg-white" },
  Climate: { icon: "sun", en: "Climate", fr: "Climat", tone: "bg-white" },
};

const sentences = (t: string) => t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/).map((x) => x.trim()).filter((x) => x.length > 25 && x.length < 320);
const DONT = /\b(do not|don't|never|avoid|forbidden|illegal|offensive|rude|impolite|frowned|taboo|not acceptable|should not|shouldn't)\b/i;
const KEY = /\d|\b(must|always|recommended|best|cheapest|easiest|free|required|essential|tip|beware|careful|scam)\b/i;

/** The guide's practical chapters as a readable spread: one headline per topic, the key facts, the rest on demand. */
export function GoodToKnow({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const page = d.country.includes("(") ? d.guidePages[0] : d.country === "Türkiye" ? "Turkey" : d.country;
  const { data, loading, error } = useFetch<{ intro: string; sections: Record<string, string>; url: string }>(`/api/guide?pages=${encodeURIComponent(page)}&practical=1`);
  if (loading) return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>;
  if (error || !data) return <Empty icon="info" title={tr("The guide is unavailable right now", "Le guide est indisponible pour l'instant")} />;
  const intro = sentences(data.intro ?? "").slice(0, 3).join(" ");
  const entries = Object.entries(data.sections).filter(([k, t]) => t && META[k]);
  const respect = data.sections.Respect ? sentences(data.sections.Respect) : [];
  const donts = respect.filter((x) => DONT.test(x)).slice(0, 4);
  const dos = respect.filter((x) => !DONT.test(x) && KEY.test(x)).slice(0, 4);
  return (
    <div>
      {lang === "fr" && <p className="mb-4 rounded-[12px] bg-linen/70 px-3 py-2 text-[12.5px] text-ink-3">{tr("", "Le guide Wikivoyage est en anglais ; les titres et l'essentiel sont traduits.")}</p>}
      {intro && (
        <div className="mb-6 grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <span className="display text-[88px] leading-[0.8] text-clay-500 md:text-[120px]">{page.slice(0, 1)}</span>
          <p className="display text-[20px] leading-relaxed text-ink md:text-[23px]">{intro}</p>
        </div>
      )}
      {(donts.length > 0 || dos.length > 0) && (
        <div className="mb-6 grid gap-3 md:grid-cols-2">
          <div className="rounded-[20px] bg-sage-50 p-5">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-sage-800"><Icon name="thumbUp" size={17} /> {tr("Do", "À faire")}</p>
            <ul className="mt-3 space-y-2 text-[13.5px] leading-snug text-sage-900">{dos.map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0" />{x}</li>)}</ul>
          </div>
          <div className="rounded-[20px] bg-clay-100/70 p-5">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-clay-800"><Icon name="thumbDown" size={17} /> {tr("Don't", "À éviter")}</p>
            <ul className="mt-3 space-y-2 text-[13.5px] leading-snug text-clay-900">{donts.map((x) => <li key={x} className="flex gap-2"><Icon name="x" size={15} className="mt-0.5 shrink-0" />{x}</li>)}</ul>
          </div>
        </div>
      )}
      <div className="columns-1 gap-4 md:columns-2 xl:columns-3 [&>*]:mb-4">
        {entries.map(([k, text]) => <Chapter key={k} k={k} text={text} />)}
      </div>
      <p className="mt-2 text-[12.5px] text-ink-3">
        <a href={data.url} target="_blank" rel="noreferrer" className="underline">Wikivoyage · {page}</a> (CC BY-SA)
      </p>
    </div>
  );
}

function Chapter({ k, text }: { k: string; text: string }) {
  const { tr, lang } = useT();
  const [open, setOpen] = useState(false);
  const m = META[k];
  const all = sentences(text);
  const head = all[0] ?? "";
  const facts = all.slice(1).filter((x) => KEY.test(x)).slice(0, 3);
  return (
    <div className={cx("break-inside-avoid rounded-[20px] border border-line p-5", m.tone)}>
      <p className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-clay-100 text-clay-700"><Icon name={m.icon} size={17} /></span>
        <span className="text-[12px] font-semibold tracking-[0.08em] text-ink-3 uppercase">{lang === "fr" ? m.fr : m.en}</span>
      </p>
      {head && <p className="display mt-3 text-[18px] leading-snug">{head}</p>}
      {facts.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-line pt-3 text-[13px] leading-snug text-ink-2">
          {facts.map((f) => <li key={f} className="flex gap-2"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-clay-500" />{f}</li>)}
        </ul>
      )}
      {open && <p className="mt-3 border-t border-line pt-3 text-[13px] leading-relaxed whitespace-pre-line text-ink-2">{text.slice(0, 3500)}{text.length > 3500 ? "…" : ""}</p>}
      {all.length > facts.length + 1 && (
        <button onClick={() => setOpen(!open)} className="mt-3 text-[12.5px] font-semibold text-clay-600 hover:underline">{open ? tr("Show less", "Moins") : tr("Read the whole chapter", "Lire tout le chapitre")}</button>
      )}
    </div>
  );
}
