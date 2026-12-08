"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/gyms";
import { loadActiveBlock, nextBlock } from "@/lib/training/block-data";
import { getT } from "@/i18n/server";
import { createProgram, type GenerateState } from "../program/actions";

/**
 * Afslut det gennemførte forløb (badge gemmes) og begynd på det næste – eller gentag det.
 * Programmet laves forfra med det nye forløbs rep-interval; fremgangen på øvelserne følger med.
 */
export async function continueBlock(prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const { supabase, user } = await requireUser();
  const active = await loadActiveBlock(supabase, user.id);
  if (!active) redirect("/program");
  if (!active.state.done) redirect("/forloeb");

  const repeat = formData.get("mode") === "repeat";
  const next = repeat ? active.block : ((await nextBlock(supabase, active.block.position)) ?? active.block);

  const now = new Date().toISOString();
  const { error } = await supabase.from("user_blocks").update({ status: "completed", completed_at: now }).eq("id", active.userBlockId);
  if (error) {
    console.error("continueBlock:", error.message);
    return { error: (await getT()).workout.errors.generic };
  }
  await supabase
    .from("user_badges")
    .upsert({ user_id: user.id, badge: `block:${active.block.id}`, user_block_id: active.userBlockId }, { onConflict: "user_block_id,badge", ignoreDuplicates: true });
  await supabase.from("user_blocks").insert({ user_id: user.id, block_id: next.id });
  revalidatePath("/", "layout");

  // Nyt program til det nye forløb (createProgram knytter det til det aktive forløb og sender videre)
  return createProgram(prev, formData);
}
