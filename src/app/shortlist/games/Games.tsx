"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BY_ID } from "@/data/destinations";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dname } from "@/lib/logic";
import { cx } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { DILEMMAS } from "@/data/dilemmas";
import { useGames } from "./shared";
import { ThisOrThat } from "./ThisOrThat";
import { Bracket } from "./Bracket";
import { PhotoQuiz } from "./PhotoQuiz";
import { Wheel } from "./Wheel";
import { HiLo } from "./HiLo";

export type GameId = "tot" | "bracket" | "quiz" | "wheel" | "hilo";
const IDS: GameId[] = ["tot", "bracket", "quiz", "hilo", "wheel"];

/** The games corner of Together: quick, silly, and every one of them feeds the decision. */
export function Games({ onSwipe }: { onSwipe: () => void }) {
  const sp = useSearchParams();
  const router = useRouter();
  const g = sp.get("g") as GameId | null;
  const open = (id: GameId | null) => router.replace(`/shortlist?tab=games${id ? `&g=${id}` : ""}`, { scroll: false });
  const back = () => open(null);
  if (g === "tot") return <ThisOrThat onBack={back} />;
  if (g === "bracket") return <Bracket onBack={back} />;
  if (g === "quiz") return <PhotoQuiz onBack={back} />;
  if (g === "wheel") return <Wheel onBack={back} />;
  if (g === "hilo") return <HiLo onBack={back} />;
  return <Hub open={open} onSwipe={onSwipe} />;
}

function Hub({ open, onSwipe }: { open: (id: GameId) => void; onSwipe: () => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { mine, theirs, me, partner } = useGames();
  if (!me) return null;
  const pName = partner?.name ?? tr("your partner", "l'autre");
  const done = (r?: Record<string, string>) => !!r && DILEMMAS.every((q) => r[q.id]);
  const totMine = done(mine.tot), totTheirs = done(theirs?.tot);
  const matches = Object.values(s.hearts).filter((w) => w.length >= 2).length;

  const meta: Record<GameId, { emoji: string; title: string; body: string; status: string; hot?: boolean; bg: string }> = {
    tot: {
      emoji: "🤔",
      title: tr("This or that", "Ceci ou cela"),
      body: tr(`${DILEMMAS.length} honeymoon dilemmas, then guess ${pName}'s answers. Find out how in sync you are.`, `${DILEMMAS.length} dilemmes de lune de miel, puis devinez les réponses de ${pName}. Découvrez à quel point vous êtes en phase.`),
      status: totMine && totTheirs ? tr("Results are in!", "Les résultats sont là !") : totMine ? tr(`Waiting for ${pName}`, `En attente de ${pName}`) : totTheirs ? tr(`${pName} has played. Your turn!`, `${pName} a joué. À vous !`) : tr("Nobody has played yet", "Personne n'a encore joué"),
      hot: (totTheirs && !totMine) || (totMine && totTheirs),
      bg: "bg-grain-clay",
    },
    bracket: {
      emoji: "🏆",
      title: tr("Dream bracket", "Le tournoi des rêves"),
      body: tr("Your favourite places go head to head until one is left. Do you crown the same one?", "Vos destinations préférées s'affrontent jusqu'à la dernière. Couronnez-vous la même ?"),
      status: mine.bracket ? tr(`Your champion: ${dname(BY_ID[mine.bracket.champion], lang)}`, `Votre championne : ${dname(BY_ID[mine.bracket.champion], lang)}`) : theirs?.bracket ? tr(`${pName} has crowned a winner. Your turn!`, `${pName} a couronné une gagnante. À vous !`) : tr("8 or 16 places", "8 ou 16 destinations"),
      hot: !!theirs?.bracket && !mine.bracket,
      bg: "bg-grain-sage",
    },
    quiz: {
      emoji: "📸",
      title: tr("Where in the world?", "C'est où, ça ?"),
      body: tr("One photo, four guesses. Heart the ones that make you want to go.", "Une photo, quatre réponses. Un cœur pour celles qui donnent envie."),
      status: [mine.quiz && tr(`You: ${mine.quiz.best}/10`, `Vous : ${mine.quiz.best}/10`), theirs?.quiz && `${pName}: ${theirs.quiz.best}/10`].filter(Boolean).join(" · ") || tr("10 rounds", "10 manches"),
      bg: "bg-grain-sage",
    },
    hilo: {
      emoji: "⚖️",
      title: tr("Higher or lower", "Plus ou moins"),
      body: tr("Pricier or cheaper? Learn what places really cost while chasing a streak.", "Plus cher ou moins cher ? Apprenez ce que coûtent vraiment les destinations en enchaînant les bonnes réponses."),
      status: [mine.hilo && tr(`Your streak: ${mine.hilo.best}`, `Votre série : ${mine.hilo.best}`), theirs?.hilo && `${pName}: ${theirs.hilo.best}`].filter(Boolean).join(" · ") || tr("Trip cost or flight time", "Coût ou temps de vol"),
      bg: "bg-grain-clay",
    },
    wheel: {
      emoji: "🎡",
      title: tr("Spin the wheel", "La roue du destin"),
      body: tr("Stuck between favourites? Let fate choose, and notice how you feel when it stops.", "Bloqués entre vos favorites ? Laissez le destin choisir, et observez ce que vous ressentez quand elle s'arrête."),
      status: mine.spin && BY_ID[mine.spin.destId] ? tr(`Last spin: ${dname(BY_ID[mine.spin.destId], lang)}`, `Dernier tour : ${dname(BY_ID[mine.spin.destId], lang)}`) : matches >= 2 ? tr(`${matches} matches on the wheel`, `${matches} matchs sur la roue`) : tr("Uses your hearts or our picks", "Avec vos cœurs ou nos suggestions"),
      bg: "bg-grain-sage",
    },
  };

  return (
    <div>
      <p className="mb-5 max-w-[640px] text-[16px] text-ink-2">
        {tr("Little games for two. Play on your own phones, then compare. Everything you pick teaches the app what you like.", "Des petits jeux à deux. Jouez chacun sur votre téléphone, puis comparez. Tout ce que vous choisissez apprend à l'appli ce que vous aimez.")}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button onClick={onSwipe} className="group card flex flex-col overflow-hidden text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-3)]">
          <GameArt emoji="💘" bg="bg-ink" />
          <GameText title={tr("Swipe & match", "Swiper et matcher")} body={tr("The original: swipe places, match when you both say yes.", "L'original : swipez, et c'est un match quand vous dites oui tous les deux.")} status={tr(`${matches} matches so far`, `${matches} matchs pour l'instant`)} />
        </button>
        {IDS.map((id) => {
          const m = meta[id];
          return (
            <button key={id} onClick={() => open(id)} className="group card flex flex-col overflow-hidden text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-3)]">
              <GameArt emoji={m.emoji} bg={m.bg} hot={m.hot} hotLabel={tr("Your move", "À vous")} />
              <GameText title={m.title} body={m.body} status={m.status} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function GameArt({ emoji, bg, hot, hotLabel }: { emoji: string; bg: string; hot?: boolean; hotLabel?: string }) {
  return (
    <div className={cx("relative grid h-36 place-items-center", bg)}>
      <span className="text-[64px] transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-115 group-hover:-rotate-6" aria-hidden>{emoji}</span>
      {hot && <span className="badge absolute top-3 right-3 bg-ivory text-clay-700 shadow-[var(--shadow-1)]" style={{ animation: "pop 400ms both" }}>● {hotLabel}</span>}
    </div>
  );
}

function GameText({ title, body, status }: { title: string; body: string; status: string }) {
  return (
    <div className="flex flex-1 flex-col p-5">
      <p className="display text-[23px] leading-tight">{title}</p>
      <p className="mt-1.5 flex-1 text-[15px] text-ink-3">{body}</p>
      <p className="mt-3 flex items-center gap-1.5 text-[14.5px] font-medium text-sage-800">
        {status} <Icon name="arrowRight" size={15} className="transition-transform group-hover:translate-x-1" />
      </p>
    </div>
  );
}
