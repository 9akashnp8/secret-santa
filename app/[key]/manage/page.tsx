import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Brand } from "@/components/Brand";
import { Loading } from "@/components/Loading";
import { isAdminKey } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { santa } from "@/lib/santa";
import { DetailsForm, LinkButtons, RedrawButton, ResetButton } from "./DrawnControls";
import { SetupForm } from "./SetupForm";

export default function ManagePage({ params }: PageProps<"/[key]/manage">) {
  return (
    <main>
      <Brand />
      <Suspense fallback={<Loading />}>
        <Manage params={params} />
      </Suspense>
    </main>
  );
}

async function Manage({ params }: Pick<PageProps<"/[key]/manage">, "params">) {
  const { key } = await params;
  if (!isAdminKey(key)) notFound();

  const s = santa();
  const event = await s.getEvent();
  if (!event?.draw) return <SetupForm adminKey={key} initial={event} />;

  const [statuses, origin] = await Promise.all([s.linkStatuses(), requestOrigin()]);
  const claimedCount = statuses.filter((row) => row.claimed).length;
  const chips = [event.budget && `Budget ${event.budget}`, event.date && formatDate(event.date)].filter(Boolean);

  return (
    <>
      <div className="card">
        <h1>{event.name}</h1>
        <p className="muted">
          The draw is done. {claimedCount} of {statuses.length} people have opened their link.
        </p>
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

      <div className="card">
        <h2>Send everyone their link</h2>
        <p className="muted small">
          Send each person their own link privately. They set a PIN the first time they open it.
        </p>
        {statuses.map(({ participant, token, claimed, resets }) => {
          const url = `${origin}/p/${token}`;
          return (
            <div className="person" key={participant.id}>
              <div className="person-head">
                <strong>{participant.name}</strong>
                <span className="row" style={{ gap: "0.35rem" }}>
                  {resets > 0 && (
                    <span className="badge reset">
                      PIN reset {resets}&times;
                    </span>
                  )}
                  <span className={`badge ${claimed ? "claimed" : "waiting"}`}>
                    {claimed ? "Opened" : "Not opened yet"}
                  </span>
                </span>
              </div>
              <p className="link-text">{url}</p>
              <div className="small-actions">
                <LinkButtons url={url} name={participant.name} eventName={event.name} />
                {claimed && (
                  <ResetButton adminKey={key} participantId={participant.id} name={participant.name} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h2>Keeping it secret</h2>
        <p className="small">
          Links show &ldquo;Opened&rdquo; once someone sets a PIN. If a friend says their link was
          already claimed but they never opened it, someone else got there first. Reset their PIN
          so they can claim it, and keep an eye on the reset counts.
        </p>
      </div>

      <div className="card">
        <details>
          <summary>Edit name, budget or date</summary>
          <DetailsForm adminKey={key} details={event} />
        </details>
      </div>

      <div className="card danger">
        <h2>Start over</h2>
        <p className="muted small">
          Need to add or remove someone? Cancel the draw, change the list and draw again. Old
          links stop working. Wishlists are kept.
        </p>
        <RedrawButton adminKey={key} />
      </div>
    </>
  );
}

async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
