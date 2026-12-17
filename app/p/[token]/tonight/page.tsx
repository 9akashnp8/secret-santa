import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { formatDate } from "@/lib/format";
import { signedIn } from "../participant";
import { TonightScreen } from "./TonightScreen";

export default function TonightPage({ params }: PageProps<"/p/[token]/tonight">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Tonight params={params} />
    </Suspense>
  );
}

async function Tonight({ params }: Pick<PageProps<"/p/[token]/tonight">, "params">) {
  const { token } = await params;
  const { s, event, recipient } = await signedIn(token);
  const [party, guesses] = await Promise.all([s.partyView(), s.revealedGuesses()]);
  // The spot only leaves the server once its time has come.
  if (!party.spot) redirect(`/p/${token}/clues`);

  return (
    <TonightScreen
      token={token}
      when={event.date ? formatDate(event.date) : ""}
      recipient={recipient.name}
      spot={party.spot}
      guesses={guesses ?? []}
    />
  );
}
