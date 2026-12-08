import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Award, Check, Trophy } from "lucide-react";
import { Card } from "@/components/ui";
import { BlockProgress } from "@/components/block-progress";
import { requireUser } from "@/lib/gyms";
import { blockComparison, blockName, loadActiveBlock, nextBlock, blockGoal } from "@/lib/training/block-data";
import { exerciseName } from "@/i18n";
import { getT } from "@/i18n/server";
import { GenerateForm } from "../program/generate-form";
import { continueBlock } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.blocks.title };
}

const fmt = (intl: string, n: number) => n.toLocaleString(intl, { maximumFractionDigits: 2 });

export default async function BlockPage() {
  const t = await getT();
  const { supabase, user } = await requireUser();
  const active = await loadActiveBlock(supabase, user.id);
  if (!active) redirect("/program");

  const [{ data: blocks }, { data: badges }, { data: profile }] = await Promise.all([
    supabase.from("program_blocks").select("*").order("position"),
    supabase.from("user_badges").select("badge, awarded_at").eq("user_id", user.id).order("awarded_at"),
    supabase.from("profiles").select("sessions_per_week").eq("id", user.id).maybeSingle(),
  ]);
  const byId = new Map((blocks ?? []).map((b) => [b.id, b]));
  const name = blockName(t, active.block);
  const s = active.state;

  // ------------------------------------------------------------------ Forløb gennemført
  if (s.done) {
    const [comparison, next] = await Promise.all([blockComparison(supabase, active.userBlockId), nextBlock(supabase, active.block.position)]);
    const allStronger = comparison.length > 0 && comparison.every((c) => c.percent > 0);
    const sessions = Math.min(4, Math.max(next?.weekly_min ?? 2, profile?.sessions_per_week ?? 3));
    return (
      <main className="space-y-5">
        <section className="rounded-3xl bg-hero p-6 text-center text-white motion-safe:animate-pop">
          <Trophy aria-hidden size={56} className="mx-auto text-accent" />
          <h1 className="mt-3 text-3xl font-black tracking-tight">{t.blocks.doneTitle}</h1>
          <p className="mt-1 text-lg font-semibold text-accent">{t.blocks.badge(name)}</p>
          <p className="mt-3 text-base text-hero-soft">{allStronger ? t.blocks.doneText(s.workouts) : t.blocks.doneTextPlain(s.workouts)}</p>
        </section>

        {comparison.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">{t.blocks.compareTitle}</h2>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
              {comparison.map((c) => (
                <li key={c.exerciseId} className="px-4 py-3">
                  <span className="block text-base font-semibold">{exerciseName(t, c)}</span>
                  <span className="block text-sm text-muted tabular-nums">{t.blocks.compareLine(fmt(t.intl, c.before), fmt(t.intl, c.after), c.percent)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Card className="space-y-4">
          {next && (
            <>
              <p className="text-base">{t.blocks.intro(blockName(t, next), next.weeks, blockGoal(t, next).toLowerCase())}</p>
              <GenerateForm sessions={sessions} label={t.blocks.continueTo(blockName(t, next))} action={continueBlock} hidden={{ mode: "next" }} />
            </>
          )}
          <GenerateForm sessions={sessions} label={t.blocks.repeat} secondary={!!next} action={continueBlock} hidden={{ mode: "repeat" }} />
        </Card>
      </main>
    );
  }

  // ------------------------------------------------------------------ I gang
  const earned = new Set((badges ?? []).map((b) => b.badge));
  return (
    <main className="space-y-5">
      <h1 className="text-3xl font-black tracking-tight">{t.blocks.title}</h1>
      <BlockProgress t={t} active={active} link={false} />
      <p className="text-sm text-muted">
        {t.blocks.thisWeek(s.thisWeek)} · {t.blocks.workoutsInBlock(s.workouts)}
      </p>
      <Card className="space-y-2">
        <p className="text-base">{t.blocks.intro(name, active.block.weeks, blockGoal(t, active.block).toLowerCase())}</p>
        <p className="text-sm text-muted">{t.blocks.noLoss}</p>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.blocks.roadmapTitle}</h2>
        <ol className="space-y-2">
          {(blocks ?? []).map((b) => {
            const isCurrent = b.id === active.block.id;
            const hasBadge = earned.has(`block:${b.id}`);
            return (
              <li
                key={b.id}
                className={`flex items-center gap-3 rounded-2xl border p-4 ${isCurrent ? "border-accent bg-accent/10" : "border-border bg-surface"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold">
                    {b.position}. {blockName(t, b)}
                  </span>
                  <span className="block text-sm text-muted">
                    {t.blocks.roadmapWeeks(b.weeks)} · {blockGoal(t, b)}
                  </span>
                </span>
                {isCurrent ? (
                  <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">{t.blocks.current}</span>
                ) : hasBadge ? (
                  <Check aria-label={t.blocks.badge(blockName(t, b))} size={22} className="shrink-0 text-accent-text" />
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>

      {earned.size > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.blocks.badgesTitle}</h2>
          <ul className="flex flex-wrap gap-2">
            {(badges ?? []).map((b, i) => {
              const def = byId.get(b.badge.replace(/^block:/, ""));
              return (
                <li key={`${b.badge}-${i}`} className="flex items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-3 py-1.5 text-sm font-semibold">
                  <Award aria-hidden size={18} className="text-accent-text" />
                  {def ? t.blocks.badge(blockName(t, def)) : b.badge}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
