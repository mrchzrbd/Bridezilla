"use client";

import { useState } from "react";
import { useStore, type Profile, type Who } from "@/lib/store";
import { Avatar, Title, Tip } from "@/components/ui";
import { TripEditor } from "@/components/Shell";
import { countryName, PASSPORT_CODES } from "@/components/Visa";

const SARAH_TITLES = ["Bridezilla, Queen of the Honeymoon", "Bridezilla, Supreme Decider", "Her Royal Bride-ness"];
const CEDRIC_TITLES = ["Chief Yes Officer", "Groom Kong", "The Yes-Man", "Minister of Nodding"];

const SORTED = [...PASSPORT_CODES].sort((a, b) => countryName(a).localeCompare(countryName(b)));

function ProfileCard({ who }: { who: Who }) {
  const { state, set } = useStore();
  const p = state.profiles[who];
  const [add, setAdd] = useState("");
  const up = (patch: Partial<Profile>) => set((s) => ({ ...s, profiles: { ...s.profiles, [who]: { ...s.profiles[who], ...patch } } }));
  const titles = who === "sarah" ? SARAH_TITLES : CEDRIC_TITLES;
  const expirySoon = p.titre.has && p.titre.expiry && p.titre.expiry < "2027-09-30";
  return (
    <section className={`card space-y-5 p-6 ${who === "sarah" ? "border-terra-200" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar who={who} />
        <div>
          <h2 className="script text-4xl text-terra-500">{p.name}</h2>
          <p className="text-sm text-muted">{p.title}</p>
        </div>
      </div>
      <label className="block">
        <span className="label">Name</span>
        <input className="field mt-1" value={p.name} onChange={(e) => up({ name: e.target.value })} />
      </label>
      <div>
        <span className="label">Official title</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {titles.map((t) => <button key={t} className="chip" aria-pressed={p.title === t} onClick={() => up({ title: t })}>{t}</button>)}
        </div>
      </div>
      <div>
        <span className="label">Passports</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {p.passports.map((c) => (
            <span key={c} className="chip chip-on">
              {countryName(c)}
              <button aria-label={`Remove ${countryName(c)}`} onClick={() => up({ passports: p.passports.filter((x) => x !== c) })} className="ml-1 opacity-80 hover:opacity-100">✕</button>
            </span>
          ))}
          {!p.passports.length && <span className="text-sm text-muted">None yet</span>}
        </div>
        <div className="mt-2 flex gap-2">
          <select className="field" value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Add a passport">
            <option value="">Add a passport...</option>
            {SORTED.filter((c) => !p.passports.includes(c)).map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!add} onClick={() => { up({ passports: [...p.passports, add] }); setAdd(""); }}>Add</button>
        </div>
      </div>
      <div className="rounded-2xl bg-sage-50 p-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.titre.has} onChange={(e) => up({ titre: { ...p.titre, has: e.target.checked } })} />
          <span>Holds a French <Tip tip="A French residence permit. It lets non-EU nationals travel in the Schengen area without a visa (90 days in 180), and some other countries relax their rules for holders.">titre de séjour</Tip></span>
        </label>
        {p.titre.has && (
          <label className="mt-3 block">
            <span className="label">Expiry date</span>
            <input type="date" className="field mt-1" value={p.titre.expiry} onChange={(e) => up({ titre: { ...p.titre, expiry: e.target.value } })} />
            {expirySoon && <p className="mt-2 text-sm text-terra-700">Heads up: it expires around the honeymoon. Renew before travelling so you can re-enter France.</p>}
          </label>
        )}
      </div>
      <label className="block">
        <span className="label">Home airport</span>
        <input className="field mt-1" value={p.homeAirport} onChange={(e) => up({ homeAirport: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Must-haves</span>
        <input className="field mt-1" placeholder="Private pool, great food, sea turtles..." value={p.must} onChange={(e) => up({ must: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Never again</span>
        <input className="field mt-1" placeholder="Long layovers, crowds, spiders..." value={p.never} onChange={(e) => up({ never: e.target.value })} />
      </label>
    </section>
  );
}

export default function ProfilePage() {
  return (
    <div className="space-y-8">
      <Title kicker="Profiles and trip settings" sub="Saved in this browser. Passports and the titre de séjour power the visa checks everywhere in the hub.">
        The happy couple
      </Title>
      <div className="grid gap-6 md:grid-cols-2">
        <ProfileCard who="sarah" />
        <ProfileCard who="cedric" />
      </div>
      <section className="card p-6">
        <h2 className="script mb-4 text-4xl text-terra-500">Our trip</h2>
        <TripEditor />
      </section>
    </div>
  );
}
