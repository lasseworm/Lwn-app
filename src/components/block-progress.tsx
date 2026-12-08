import Link from "next/link";
import { CalendarCheck, ChevronRight, Trophy } from "lucide-react";
import type { Dictionary } from "@/i18n";
import { blockGoal, blockName, type ActiveBlock } from "@/lib/training/block-data";

/** Ugens status – kun det, der er sket; aldrig noget negativt */
export function weekStatusText(t: Dictionary, a: ActiveBlock) {
  const s = a.state;
  return s.status === "bonus" ? t.blocks.status.bonus(s.bonus) : t.blocks.status[s.status];
}

/** Forløbets navn, "Uge X af Y", fremdriftsbjælke, mål og ugens status */
export function BlockProgress({ t, active, link = true }: { t: Dictionary; active: ActiveBlock; link?: boolean }) {
  const s = active.state;
  const name = blockName(t, active.block);
  const body = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-bold">{name}</span>
        <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">{t.blocks.weekOf(s.currentWeek, s.weeks)}</span>
      </div>
      <div
        role="progressbar"
        aria-label={t.blocks.weekOf(s.currentWeek, s.weeks)}
        aria-valuemin={0}
        aria-valuemax={s.weeks}
        aria-valuenow={s.trainingWeeks}
        className="mt-3 h-3 overflow-hidden rounded-full bg-border/60"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(4, Math.round(s.progress * 100))}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted">{t.blocks.goal(blockGoal(t, active.block))}</p>
      {s.done ? (
        <p className="mt-2 flex items-center gap-2 text-base font-semibold">
          <Trophy aria-hidden size={20} className="shrink-0 text-accent-text" />
          {t.blocks.doneTitle}
        </p>
      ) : (
        <p className="mt-2 flex items-center gap-2 text-base font-semibold">
          <CalendarCheck aria-hidden size={20} className="shrink-0 text-accent-text" />
          {weekStatusText(t, active)}
        </p>
      )}
      {s.isTestWeek && (
        <p className="mt-2 rounded-xl bg-accent/15 px-3 py-2 text-sm">
          <strong>{t.blocks.testWeekTitle}</strong> {t.blocks.testWeek}
        </p>
      )}
    </>
  );
  if (!link) return <div className="rounded-2xl border border-border bg-surface p-4">{body}</div>;
  return (
    <Link href="/forloeb" className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-accent/50">
      <span className="min-w-0 flex-1">{body}</span>
      <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
    </Link>
  );
}
