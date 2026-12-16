"use client";

import Link from "next/link";
import { GUIDES, GUIDE_BY_ID } from "@/data/guides";
import { STAGE_LABEL } from "@/lib/model";
import { useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { Crumbs } from "@/components/ui";

export function GuideArticle({ id }: { id: string }) {
  const g = GUIDE_BY_ID[id];
  const { tr, L } = useT();
  const related = GUIDES.filter((x) => x.id !== id && x.stage === g.stage).slice(0, 3);
  const i = GUIDES.findIndex((x) => x.id === id);
  const next = GUIDES[(i + 1) % GUIDES.length];
  return (
    <div className="mx-auto max-w-[1040px]">
      <Crumbs items={[{ label: tr("Guides", "Guides"), href: "/guides" }, { label: L(g.title) }]} />
      <div className="grid gap-10 lg:grid-cols-[1fr_260px]">
        <article>
          <header className="mb-8 border-b border-line pb-8">
            <p className="eyebrow mb-3 flex items-center gap-2"><Icon name={g.icon} size={16} /> {L(STAGE_LABEL[g.stage])} · {tr(`${g.minutes} min read`, `${g.minutes} min de lecture`)}</p>
            <h1 className="display text-[36px] leading-[1.08] md:text-[48px]">{L(g.title)}</h1>
            <p className="mt-3 text-[18px] text-ink-2">{L(g.summary)}</p>
          </header>
          {g.sections.map((s, k) => (
            <section key={k} id={`s${k}`} className="mb-9 scroll-mt-24">
              <h2 className="display mb-3 text-[24px]">{L(s.h)}</h2>
              {s.p.map((p, j) => (
                <p key={j} className="mb-4 max-w-[68ch] text-[17px] leading-[1.7] text-ink-2">{L(p)}</p>
              ))}
            </section>
          ))}
          {g.sources && (
            <div className="rounded-[var(--radius-md)] bg-linen p-5">
              <p className="mb-2 text-[14.5px] font-semibold">{tr("Official sources to check", "Sources officielles à vérifier")}</p>
              <ul className="space-y-1.5 text-[15.5px]">
                {g.sources.map((s) => (
                  <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sage-700 underline">{s.label} <Icon name="external" size={15} /></a></li>
                ))}
              </ul>
            </div>
          )}
          <Link href={`/guides/${next.id}`} className="card card-hover group mt-10 flex items-center gap-4 p-5">
            <span className="flex-1">
              <span className="eyebrow block">{tr("Next guide", "Guide suivant")}</span>
              <span className="mt-1 block text-[17px] font-semibold">{L(next.title)}</span>
            </span>
            <Icon name="arrowRight" className="transition-transform group-hover:translate-x-1" />
          </Link>
        </article>
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-8">
            <nav>
              <p className="eyebrow mb-3">{tr("In this guide", "Dans ce guide")}</p>
              <ul className="space-y-2 border-l border-line text-[15px]">
                {g.sections.map((s, k) => (
                  <li key={k}><a href={`#s${k}`} className="-ml-px block border-l border-transparent pl-3 text-ink-3 hover:border-ink hover:text-ink">{L(s.h)}</a></li>
                ))}
              </ul>
            </nav>
            {related.length > 0 && (
              <div>
                <p className="eyebrow mb-3">{tr("Related", "Voir aussi")}</p>
                <ul className="space-y-2.5 text-[15.5px]">
                  {related.map((r) => <li key={r.id}><Link href={`/guides/${r.id}`} className="font-medium hover:underline">{L(r.title)}</Link></li>)}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
