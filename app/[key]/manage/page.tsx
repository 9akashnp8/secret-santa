import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Globe, GLOBE } from "@/components/Globe";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Arrow, Stage } from "@/components/ui";
import { isAdminKey } from "@/lib/admin";
import { formatShortDate, formatTime } from "@/lib/format";
import { santa, type PartyView } from "@/lib/santa";
import { DetailsEditor, PersonRow, RedrawButton } from "./DrawnControls";
import { SetupForm } from "./SetupForm";

export default function ManagePage({ params }: PageProps<"/[key]/manage">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Manage params={params} />
    </Suspense>
  );
}

async function Manage({ params }: Pick<PageProps<"/[key]/manage">, "params">) {
  const { key } = await params;
  if (!isAdminKey(key)) notFound();
  await connection();

  const s = santa();
  const event = await s.getEvent();
  if (!event?.draw) return <SetupForm adminKey={key} initial={event} />;

  const [statuses, origin, party] = await Promise.all([s.linkStatuses(), requestOrigin(), s.partyView()]);
  const opened = statuses.filter((row) => row.claimed).length;
  const chips = [
    event.budget,
    event.date && formatShortDate(event.date),
    party.total > 0 && `${party.open.length} of ${party.total} clues out`,
  ].filter(Boolean) as string[];

  return (
    <Stage globe={<Globe id="desk" seed={43} calmCount={22} {...GLOBE.slice} />}>
      <div style={{ margin: "4px 12px 0" }}>
        <h1 className="disp" style={{ fontSize: 32 }}>
          {event.name}
        </h1>
        <p className="mut" style={{ marginTop: 8 }}>
          The draw is done.{" "}
          <strong style={{ color: "var(--cream)" }}>
            {opened} of {statuses.length}
          </strong>{" "}
          have opened their link.
        </p>
        {chips.length > 0 && (
          <div className="chips" style={{ marginTop: 12 }}>
            {chips.map((chip) => (
              <span className="chip" key={chip}>
                {chip}
              </span>
            ))}
          </div>
        )}

        <div className="sec">
          <h2 className="h2">Send everyone their link</h2>
          <p className="mut">One link each, sent privately. They set a PIN the first time they open it.</p>
          <ul>
            {statuses.map(({ participant, token, claimed, resets }) => (
              <PersonRow
                key={participant.id}
                adminKey={key}
                participantId={participant.id}
                name={participant.name}
                url={`${origin}/p/${token}`}
                eventName={event.name}
                claimed={claimed}
                resets={resets}
              />
            ))}
          </ul>
        </div>

        <div className="sec">
          <h2 className="h2">Clues to the party</h2>
          <p className="mut">{clueSummary(party)}</p>
          <Link href={`/${key}/manage/clues`} className="ghostbtn" style={{ alignSelf: "flex-start" }}>
            {party.total || party.revealDate ? "Edit clues" : "Write the clues"}
            <Arrow size={16} />
          </Link>
        </div>

        <div className="sec">
          <h2 className="h2">Keeping it secret</h2>
          <p className="mut">
            A link shows Opened once someone sets a PIN. If a friend says theirs was already claimed but they never
            opened it, someone else got there first. Reset their PIN and keep an eye on the reset counts.
          </p>
        </div>

        <DetailsEditor adminKey={key} details={event} />

        <div className="sec danger-zone">
          <h2 className="h2">Start over</h2>
          <p className="mut">
            Adding or removing someone? Cancel the draw, change the list and draw again. Old links stop working.
            Wishlists and clues stay.
          </p>
          <RedrawButton adminKey={key} />
        </div>
      </div>
    </Stage>
  );
}

function clueSummary(party: PartyView): string {
  const drop = party.revealDate
    ? `the spot drops on ${formatShortDate(party.revealDate)} at ${formatTime(party.revealTime)}`
    : "you haven’t set the spot yet";
  if (party.spot) return "The spot is out. Everyone can see it now, along with the sealed guesses.";
  if (!party.total) return `No clues yet, and ${drop}. Friends see a clue card once you add some.`;
  const next = party.locked[0];
  const start = `${party.open.length} of ${party.total} clues are out.`;
  return next
    ? `${start} The next opens ${formatShortDate(next.date)}, and ${drop}.`
    : `${start} That’s all of them, and ${drop}.`;
}

async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
