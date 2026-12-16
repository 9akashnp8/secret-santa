import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Brand } from "@/components/Brand";
import { Loading } from "@/components/Loading";
import { formatDate } from "@/lib/format";
import { santa, type EventRecord } from "@/lib/santa";
import { sessionCookie } from "@/lib/session-cookie";
import { ClaimForm, RevealCard, UnlockForm, WishlistForm } from "./Forms";

export default function ParticipantPage({ params }: PageProps<"/p/[token]">) {
  return (
    <main>
      <Brand />
      <Suspense fallback={<Loading />}>
        <Participant params={params} />
      </Suspense>
    </main>
  );
}

async function Participant({ params }: Pick<PageProps<"/p/[token]">, "params">) {
  const { token } = await params;
  const s = santa();
  const view = await s.viewLink(token);
  if (!view) notFound();
  const { event, participant, recipient } = view;

  if (!(await s.isClaimed(token))) {
    return (
      <>
        <EventHeader event={event} greeting={`Hi ${participant.name}!`} />
        <div className="card">
          <h2>Set your PIN</h2>
          <p className="small">
            This link is just for you. Choose a PIN so only you can open it, on this phone or any
            other.
          </p>
          <ClaimForm token={token} />
        </div>
      </>
    );
  }

  const session = (await cookies()).get(sessionCookie(token).name)?.value;
  if (!(await s.isSessionValid(token, session))) {
    return (
      <>
        <EventHeader event={event} greeting={`Hi ${participant.name}!`} />
        <div className="card">
          <h2>Enter your PIN</h2>
          <UnlockForm token={token} />
          <p className="notice">
            <strong>Never set a PIN?</strong> Then someone else opened your link before you. Tell
            the organizer so they can reset it.
          </p>
          <p className="muted small">Forgot your PIN? The organizer can reset it for you.</p>
        </div>
      </>
    );
  }

  const [theirWishlist, myWishlist] = await Promise.all([
    s.getWishlist(recipient.id),
    s.getWishlist(participant.id),
  ]);

  return (
    <>
      <EventHeader event={event} greeting={`Hi ${participant.name}!`} />
      <div className="card">
        <RevealCard recipient={recipient.name} wishlist={theirWishlist} />
      </div>
      <div className="card">
        <WishlistForm token={token} initial={myWishlist} />
        <p className="muted small" style={{ marginTop: "0.75rem" }}>
          Whoever drew you sees this. You can change it any time.
        </p>
      </div>
      <div className="card">
        <h2>Who&rsquo;s taking part</h2>
        <ul className="names">
          {event.participants.map((p) => (
            <li key={p.id}>{p.name}</li>
          ))}
        </ul>
      </div>
      <p className="muted small" style={{ textAlign: "center" }}>
        Keep this link to yourself. Forgot your PIN? Ask the organizer to reset it.
      </p>
    </>
  );
}

function EventHeader({ event, greeting }: { event: EventRecord; greeting: string }) {
  const chips = [event.budget && `Budget ${event.budget}`, event.date && formatDate(event.date)].filter(Boolean);
  return (
    <div className="card">
      <p className="muted" style={{ marginBottom: "0.25rem" }}>
        {greeting}
      </p>
      <h1>{event.name}</h1>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((chip) => (
            <span className="chip" key={chip as string}>
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
