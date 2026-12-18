import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LoadingScreen } from "@/components/LoadingScreen";
import { daysBetween } from "@/lib/clock";
import { santa } from "@/lib/santa";
import { sessionCookie } from "@/lib/session-cookie";
import { PinScreen } from "./PinScreen";
import { ReturnScreen } from "./ReturnScreen";
import { RevealScreen } from "./RevealScreen";

export default function ParticipantPage({ params }: PageProps<"/p/[token]">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Participant params={params} />
    </Suspense>
  );
}

async function Participant({ params }: Pick<PageProps<"/p/[token]">, "params">) {
  const { token } = await params;
  // Clue dates and the spot reveal read the clock, so this is per-request.
  await connection();
  const s = santa();
  const view = await s.viewLink(token);
  if (!view) notFound();
  const { event, participant, recipient } = view;

  if (!(await s.isClaimed(token))) {
    return <PinScreen key="claim" token={token} name={participant.name} mode="claim" />;
  }

  const session = (await cookies()).get(sessionCookie(token).name)?.value;
  if (!(await s.isSessionValid(token, session))) {
    return <PinScreen key="unlock" token={token} name={participant.name} mode="unlock" />;
  }

  const [theirWishlist, myWishlist, party, seen] = await Promise.all([
    s.getWishlist(recipient.id),
    s.getWishlist(participant.id),
    s.partyView(),
    s.hasSeen(token),
  ]);

  if (!seen) {
    return (
      <RevealScreen
        token={token}
        name={participant.name}
        recipient={recipient.name}
        theirWishlist={theirWishlist}
        party={party}
      />
    );
  }

  return (
    <ReturnScreen
      token={token}
      name={participant.name}
      recipient={recipient.name}
      theirWishlist={theirWishlist}
      myWishlist={myWishlist}
      sleeps={sleepsLabel(party.today, event.date)}
      budget={event.budget}
      party={party}
    />
  );
}

function sleepsLabel(today: string, date: string): string | null {
  if (!date) return null;
  const days = daysBetween(today, date);
  if (days < 0) return null;
  if (days === 0) return "It’s today";
  return days === 1 ? "1 sleep to go" : `${days} sleeps to go`;
}
