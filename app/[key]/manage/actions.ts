"use server";

import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { isAdminKey } from "@/lib/admin";
import { santa, SantaError, type PartyPlan, type SetupInput } from "@/lib/santa";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

async function asAdmin(key: string, work: () => Promise<string | void>): Promise<ActionResult> {
  if (!isAdminKey(key)) notFound();
  try {
    const message = await work();
    refresh();
    return { ok: true, message: message || undefined };
  } catch (error) {
    if (error instanceof SantaError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function saveSetupAction(key: string, input: SetupInput) {
  return asAdmin(key, async () => {
    await santa().saveSetup(input);
    return "Saved.";
  });
}

export async function saveAndDrawAction(key: string, input: SetupInput) {
  return asAdmin(key, async () => {
    const s = santa();
    await s.saveSetup(input);
    await s.runDraw();
  });
}

export async function updateDetailsAction(
  key: string,
  _previous: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  return asAdmin(key, async () => {
    await santa().updateDetails({
      name: String(form.get("name") ?? ""),
      budget: String(form.get("budget") ?? ""),
      date: String(form.get("date") ?? ""),
    });
    return "Saved.";
  });
}

export async function resetClaimAction(key: string, participantId: string) {
  return asAdmin(key, () => santa().resetClaim(participantId));
}

export async function cancelDrawAction(key: string) {
  return asAdmin(key, () => santa().cancelDraw());
}

export async function savePlanAction(key: string, plan: PartyPlan) {
  return asAdmin(key, async () => {
    await santa().savePlan(plan);
    return "Saved. Clues turn up on their dates.";
  });
}
