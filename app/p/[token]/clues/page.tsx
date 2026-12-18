import Link from "next/link";
import { Suspense } from "react";
import { Globe, GLOBE } from "@/components/Globe";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Arrow, BackArrow, Holder, LockIcon, Stage } from "@/components/ui";
import { formatShortDate, formatTime } from "@/lib/format";
import { signedIn } from "../participant";
import { FlipClue, GuessSection } from "./Guess";

export default function CluesPage({ params }: PageProps<"/p/[token]/clues">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Clues params={params} />
    </Suspense>
  );
}

async function Clues({ params }: Pick<PageProps<"/p/[token]/clues">, "params">) {
  const { token } = await params;
  const { s, participant } = await signedIn(token);
  const [party, guess] = await Promise.all([s.partyView(), s.getGuess(participant.id)]);
  const back = `/p/${token}`;
  const when = party.revealDate ? `${formatShortDate(party.revealDate)}, ${formatTime(party.revealTime)}` : "";

  return (
    <Stage globe={<Globe id="clues" seed={37} calmCount={22} {...GLOBE.slice} />} docked>
      <div style={{ margin: "4px 12px 0" }}>
        <h1 className="disp" style={{ fontSize: 32 }}>
          Where’s the party?
        </h1>
        <p className="mut" style={{ marginTop: 8 }}>
          {party.total ? "A new clue every few days. " : ""}
          {party.revealDate
            ? `The spot itself drops on ${formatShortDate(party.revealDate)} at ${formatTime(party.revealTime)}. `
            : "The spot itself drops on the day. "}
          Guess all you like; out loud is cheating.
        </p>

        <div className="stack" style={{ marginTop: 24 }}>
          {party.open.map((clue) => (
            <Holder key={clue.number} lip={`Clue ${clue.number} · ${clue.isNew ? "today" : formatShortDate(clue.date)}`}>
              {clue.isNew ? (
                <FlipClue text={clue.text} number={clue.number} />
              ) : (
                <span className="card">
                  <span className="clue">{clue.text}</span>
                </span>
              )}
            </Holder>
          ))}
          {party.locked.map((clue, i) => (
            <Holder key={clue.number} lip={`Clue ${clue.number} · ${formatShortDate(clue.date)}`}>
              <span className="slot">
                <LockIcon />
                {i === 0 ? "Not yet. Patience." : "Locked tight"}
              </span>
            </Holder>
          ))}
          {party.total === 0 && (
            <p className="mut">No clues yet. The organizer is still being mysterious.</p>
          )}

          {party.spot ? (
            <Link href={`${back}/tonight`} className="plaque brass" style={{ margin: 0, textDecoration: "none", gap: 2, minHeight: 84 }}>
              <span className="screw l" />
              <span className="screw r" />
              <span className="eng" style={{ fontSize: 22, letterSpacing: "0.1em" }}>
                The spot itself
              </span>
              <span style={{ fontSize: 14, fontWeight: 600, color: "var(--engraved)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                It’s out. Shake the globe <Arrow />
              </span>
            </Link>
          ) : (
            when && (
              <div className="plaque brass" style={{ margin: 0, gap: 2, minHeight: 84 }}>
                <span className="screw l" />
                <span className="screw r" />
                <span className="eng" style={{ fontSize: 22, letterSpacing: "0.1em" }}>
                  The spot itself
                </span>
                <span style={{ fontSize: 14, fontWeight: 600, color: "var(--engraved)" }}>{when}. Same globe, one last shake.</span>
              </div>
            )
          )}
        </div>

        <GuessSection token={token} sealed={guess} closed={Boolean(party.spot)} />

        <Link href={back} className="textbtn" style={{ marginTop: 24 }}>
          <BackArrow />
          Back to my globe
        </Link>
      </div>
    </Stage>
  );
}
