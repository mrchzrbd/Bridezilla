"use client";

import { useMemo, useState } from "react";
import { BY_ID } from "@/data/destinations";
import type { InspoItem } from "@/lib/model";
import { dname } from "@/lib/logic";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useFetch } from "@/lib/useFetch";
import { voicesFor } from "@/lib/links";
import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui";
import { SectionHead } from "./Sections";

/** What a pasted link can show inside the app, using each site's own public embed. */
export type Embed =
  | { kind: "youtube"; src: string }
  | { kind: "tiktok"; src: string }
  | { kind: "instagram"; src: string }
  | { kind: "pinterest"; src: string }
  | { kind: "maps"; src: string }
  | { kind: "card" };

export function embedFor(raw: string): Embed {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { kind: "card" };
  }
  const h = u.hostname.replace(/^www\.|^m\./, "");
  if (h === "youtu.be") return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}` };
  if (h.endsWith("youtube.com")) {
    const id = u.searchParams.get("v") ?? u.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/)?.[2];
    if (id) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (h.endsWith("tiktok.com")) {
    const id = u.pathname.match(/\/video\/(\d+)/)?.[1];
    if (id) return { kind: "tiktok", src: `https://www.tiktok.com/embed/v2/${id}` };
  }
  if (h.endsWith("instagram.com")) {
    const m = u.pathname.match(/\/(p|reel|tv)\/([\w-]+)/);
    if (m) return { kind: "instagram", src: `https://www.instagram.com/${m[1] === "reel" ? "reel" : "p"}/${m[2]}/embed` };
  }
  if (h.startsWith("pinterest.")) {
    const id = u.pathname.match(/\/pin\/(\d+)/)?.[1];
    if (id) return { kind: "pinterest", src: `https://assets.pinterest.com/ext/embed.html?id=${id}` };
  }
  if (h === "google.com" && u.pathname.startsWith("/maps")) {
    const place = u.searchParams.get("query") ?? u.searchParams.get("q") ?? decodeURIComponent(u.pathname.match(/\/place\/([^/]+)/)?.[1] ?? "").replace(/\+/g, " ");
    if (place) return { kind: "maps", src: `https://www.google.com/maps?q=${encodeURIComponent(place)}&output=embed` };
  }
  return { kind: "card" };
}

const SITE_NAME: Record<string, string> = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", pinterest: "Pinterest", maps: "Google Maps" };

export function EmbedView({ url, compact }: { url: string; compact?: boolean }) {
  const e = embedFor(url);
  if (e.kind === "card") return <LinkCard url={url} />;
  const tall = e.kind === "tiktok" || e.kind === "instagram";
  return (
    <iframe
      src={e.src}
      title={SITE_NAME[e.kind]}
      loading="lazy"
      allow="encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
      className={cx("block w-full border-0 bg-linen", tall ? (compact ? "h-[520px]" : "h-[580px]") : e.kind === "pinterest" ? "h-[460px]" : "aspect-video")}
    />
  );
}

function LinkCard({ url }: { url: string }) {
  const { data } = useFetch<{ title: string | null; image: string | null; site: string; description?: string | null }>(`/api/linkcard?url=${encodeURIComponent(url)}`);
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  })();
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      {data?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.image} alt="" className="aspect-[1.6] w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
      )}
      <div className="p-3">
        <p className="text-[11.5px] font-semibold tracking-wide text-ink-3 uppercase">{host}</p>
        <p className="mt-1 line-clamp-2 text-[14px] font-semibold">{data?.title ?? url}</p>
        {data?.description && <p className="mt-1 line-clamp-2 text-[12.5px] text-ink-3">{data.description}</p>}
      </div>
    </a>
  );
}

/** One wall for the couple: paste any TikTok, Reel, YouTube, Pin, Maps or review link and it plays or previews here. */
export function InspirationSection({ destId }: { destId?: string }) {
  const { tr, lang } = useT();
  const { s, me, update, toast } = useStore();
  const [url, setUrl] = useState("");
  const [place, setPlace] = useState<string | null>(destId ?? s.shortlist[0] ?? null);
  const [filter, setFilter] = useState<string | "all">(destId ?? "all");
  const items = useMemo(() => (s.inspo ?? []).filter((x) => !x.deleted).sort((a, b) => b.at.localeCompare(a.at)), [s.inspo]);
  const shown = filter === "all" ? items : items.filter((x) => x.destId === filter);
  const placeIds = [...new Set([...s.shortlist, ...items.map((x) => x.destId).filter((x): x is string => !!x)])].filter((id) => BY_ID[id]);
  const d = place ? BY_ID[place] : null;

  const add = () => {
    const clean = url.trim();
    try {
      if (new URL(clean).protocol !== "https:") throw 0;
    } catch {
      toast({ text: tr("Paste a full link starting with https://", "Collez un lien complet qui commence par https://"), tone: "default" });
      return;
    }
    const at = new Date().toISOString();
    const item: InspoItem = { id: `in-${Date.now().toString(36)}`, url: clean, destId: place, by: me?.id ?? "", at, updatedAt: at };
    update((p) => ({ ...p, inspo: [item, ...(p.inspo ?? [])] }), { en: "added a link to the inspiration wall", fr: "a ajouté un lien au mur d'inspiration" });
    setUrl("");
  };
  const remove = (id: string) => update((p) => ({ ...p, inspo: (p.inspo ?? []).map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: new Date().toISOString() } : x)) }));

  return (
    <section>
      {!destId && (
        <SectionHead
          title={tr("Inspiration wall", "Mur d'inspiration")}
          sub={tr(
            "Paste a TikTok, Instagram reel, YouTube video, Pinterest pin or Google Maps link: it plays right here, for both of you. Reviews and hotel links show as cards.",
            "Collez un lien TikTok, réel Instagram, vidéo YouTube, épingle Pinterest ou Google Maps : il se lit ici, pour vous deux. Les avis et les hôtels s'affichent en fiches.",
          )}
        />
      )}
      <div className="rounded-[18px] border border-line bg-white p-4">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label className="sr-only" htmlFor="inspo-url">
            {tr("Link", "Lien")}
          </label>
          <input id="inspo-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={tr("https://www.tiktok.com/@…/video/…", "https://www.tiktok.com/@…/video/…")} className="h-11 min-w-0 flex-1 rounded-full border border-line px-4 text-[14px]" />
          <button className="btn btn-primary h-11" type="submit">
            <Icon name="plus" size={16} /> {tr("Add to the wall", "Ajouter au mur")}
          </button>
        </form>
        {!destId && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[12.5px] text-ink-3">{tr("For", "Pour")}</span>
            <button className={cx("chip !h-8 !text-[12.5px]", place === null && "!bg-ink !text-ivory")} onClick={() => setPlace(null)}>
              {tr("No place yet", "Aucun lieu")}
            </button>
            {placeIds.map((id) => (
              <button key={id} className={cx("chip !h-8 !text-[12.5px]", place === id && "!bg-ink !text-ivory")} onClick={() => setPlace(id)}>
                {dname(BY_ID[id], lang)}
              </button>
            ))}
          </div>
        )}
        {d && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
            <span className="text-[12.5px] text-ink-3">{tr(`Find links for ${dname(d, lang)} on`, `Trouver des liens pour ${dname(d, lang)} sur`)}</span>
            {voicesFor(d, lang)
              .filter((v) => ["tiktok", "instagram", "youtube", "pinterest", "google", "tripadvisor"].includes(v.id))
              .map((v) => (
                <a key={v.id} href={v.url} target="_blank" rel="noopener noreferrer" className="chip !h-8 !text-[12.5px]">
                  {v.name} <Icon name="external" size={12} />
                </a>
              ))}
          </div>
        )}
      </div>

      {!destId && placeIds.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-1.5">
          <button className={cx("chip", filter === "all" && "!bg-ink !text-ivory")} onClick={() => setFilter("all")}>
            {tr("Everything", "Tout")} <span className="num opacity-70">{items.length}</span>
          </button>
          {placeIds.map((id) => (
            <button key={id} className={cx("chip", filter === id && "!bg-ink !text-ivory")} onClick={() => setFilter(id)}>
              {dname(BY_ID[id], lang)} <span className="num opacity-70">{items.filter((x) => x.destId === id).length}</span>
            </button>
          ))}
        </div>
      )}

      {shown.length ? (
        <div className="mt-4 columns-1 gap-4 sm:columns-2 xl:columns-3 2xl:columns-4">
          {shown.map((x) => {
            const who = s.travellers.find((t) => t.id === x.by)?.name;
            return (
              <article key={x.id} className="mb-4 break-inside-avoid overflow-hidden rounded-[16px] border border-line bg-white">
                <EmbedView url={x.url} compact />
                <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2 text-[12px] text-ink-3">
                  <span className="truncate">
                    {x.destId && BY_ID[x.destId] ? dname(BY_ID[x.destId], lang) : tr("General", "Général")}
                    {who ? ` · ${who}` : ""}
                  </span>
                  <span className="flex gap-1">
                    <a href={x.url} target="_blank" rel="noopener noreferrer" className="rounded-full p-1.5 hover:bg-linen" aria-label={tr("Open the original", "Ouvrir l'original")}>
                      <Icon name="external" size={14} />
                    </a>
                    <button onClick={() => remove(x.id)} className="rounded-full p-1.5 hover:bg-linen" aria-label={tr("Remove", "Retirer")}>
                      <Icon name="trash" size={14} />
                    </button>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="mt-6 rounded-[16px] bg-linen p-6 text-[14px] text-ink-3">
          {tr(
            "Nothing on the wall yet. Open TikTok or Instagram from the buttons above, copy a video's link (Share, then Copy link) and paste it here.",
            "Rien sur le mur pour l'instant. Ouvrez TikTok ou Instagram avec les boutons ci-dessus, copiez le lien d'une vidéo (Partager, puis Copier le lien) et collez-le ici.",
          )}
        </p>
      )}
    </section>
  );
}
