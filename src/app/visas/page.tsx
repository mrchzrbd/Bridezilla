"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DESTINATIONS } from "@/data/destinations";
import { useStore, type Who } from "@/lib/store";
import { useFetch } from "@/lib/useFetch";
import { Avatar, Empty, Segmented, SourceNote, Title } from "@/components/ui";
import { countryName, interpret, VisaBadge, type VisaData, type VisaLevel } from "@/components/Visa";

const RANK: Record<VisaLevel, number> = { easy: 0, online: 1, arrival: 2, unknown: 3, hard: 4 };

export default function Visas() {
  const { state } = useStore();
  const [view, setView] = useState<"easiest" | "az">("easiest");
  const passports = Array.from(new Set([...state.profiles.sarah.passports, ...state.profiles.cedric.passports]));
  const dest = Array.from(new Set(DESTINATIONS.map((d) => d.countryCode))).join(",");
  const { data, loading, error } = useFetch<VisaData>(passports.length ? `/api/visa?passports=${passports.join(",")}&dest=${dest}` : null);

  const rows = useMemo(() => {
    const list = DESTINATIONS.map((d) => {
      const per = (["sarah", "cedric"] as Who[]).map((w) => {
        const p = state.profiles[w];
        const best = p.passports
          .map((pp) => ({ pp, r: interpret(data?.requirements[pp]?.[d.countryCode], pp, d, p.titre) }))
          .sort((a, b) => RANK[a.r.level] - RANK[b.r.level])[0];
        return { w, best };
      });
      const worst = Math.max(...per.map((x) => (x.best ? RANK[x.best.r.level] : 3)));
      return { d, per, worst };
    });
    return view === "easiest" ? list.sort((a, b) => a.worst - b.worst || a.d.name.localeCompare(b.d.name)) : list.sort((a, b) => a.d.name.localeCompare(b.d.name));
  }, [data, state.profiles, view]);

  return (
    <div>
      <Title kicker="Passports, visas and titre de séjour" sub="Live entry rules for both of you, for every place in the hub. When you hold several passports we use the easiest one.">
        Can we get in?
      </Title>
      {!passports.length ? (
        <Empty title="Passports first" body="Tell the hub which passports Sarah and Cédric hold (and any titre de séjour), and every destination gets a personal entry check."
          action={<Link href="/profile" className="btn btn-primary">Add passports</Link>} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-4">
            {(["sarah", "cedric"] as Who[]).map((w) => (
              <span key={w} className="flex items-center gap-2 text-sm">
                <Avatar who={w} small /> {state.profiles[w].passports.map(countryName).join(" + ") || "no passport yet"}
                {state.profiles[w].titre.has && <span className="badge bg-sage-100 text-sage-800">titre de séjour</span>}
              </span>
            ))}
            <div className="ml-auto"><Segmented label="Order" value={view} onChange={setView} options={[{ value: "easiest", label: "Easiest first" }, { value: "az", label: "A to Z" }]} /></div>
          </div>
          {loading && <div className="skeleton h-96 rounded-3xl" />}
          {error && <p className="text-muted">The visa data could not load right now. Please try again shortly.</p>}
          {data && (
            <div className="card divide-y divide-sage-100">
              {rows.map(({ d, per }) => (
                <div key={d.id} className="grid gap-3 p-4 md:grid-cols-[220px_1fr_1fr]">
                  <Link href={`/destinations/${d.id}`} className="font-medium hover:underline">{d.name}<span className="block text-sm font-normal text-muted">{d.country}</span></Link>
                  {per.map(({ w, best }) => (
                    <div key={w} className="flex items-start gap-2 text-sm">
                      <Avatar who={w} small />
                      {best ? <div><VisaBadge level={best.r.level} /> <span className="ml-1">{best.r.text}</span></div> : <span className="text-muted">Add a passport</span>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          <SourceNote>
            Source: open Passport Index dataset, refreshed daily here. Entry rules change, so confirm on the destination&apos;s official site or{" "}
            <a className="underline" href="https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/" target="_blank" rel="noreferrer">France Diplomatie</a> before booking.
            Passports should be valid at least 6 months after your return.
          </SourceNote>
        </>
      )}
    </div>
  );
}
