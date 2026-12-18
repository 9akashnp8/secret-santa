import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LoadingScreen } from "@/components/LoadingScreen";
import { isAdminKey } from "@/lib/admin";
import { santa } from "@/lib/santa";
import { ClueEditor } from "./ClueEditor";

export default function ManageCluesPage({ params }: PageProps<"/[key]/manage/clues">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ManageClues params={params} />
    </Suspense>
  );
}

async function ManageClues({ params }: Pick<PageProps<"/[key]/manage/clues">, "params">) {
  const { key } = await params;
  if (!isAdminKey(key)) notFound();
  await connection();

  const s = santa();
  const [plan, guesses, event] = await Promise.all([s.getPlan(), s.guessCount(), s.getEvent()]);
  return (
    <ClueEditor
      adminKey={key}
      initial={plan}
      today={s.clock().date}
      defaultRevealDate={event?.date ?? ""}
      guesses={guesses}
      drawn={Boolean(event?.draw)}
    />
  );
}
