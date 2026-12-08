import type { ReactNode } from "react";
import { CalendarCheck, CalendarDays, Dumbbell, Trophy, type LucideIcon } from "lucide-react";
import type { Milestone, MilestoneKind } from "@/lib/training/achievements";
import { getT } from "@/i18n/server";

const ICONS: Record<MilestoneKind, LucideIcon> = {
  sessions: CalendarCheck,
  records: Trophy,
  volume: Dumbbell,
  weeks: CalendarDays,
};

export const fmtDay = (intl: string, iso: string) => new Date(iso).toLocaleDateString(intl, { day: "numeric", month: "short", year: "numeric" });

/** Vandret fremskridtsstreg (0–1) med tekst ved siden af til skærmlæsere */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label} className="h-3 w-full overflow-hidden rounded-full bg-background">
      {/* Mindst en lille stump, så en tom streg stadig ligner en streg */}
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(pct, 3)}%` }} />
    </div>
  );
}

/** Medalje for én milepæl: fyldt orange når den er nået, stiplet når den venter */
export async function MilestoneBadge({ milestone, fresh = false }: { milestone: Milestone; fresh?: boolean }) {
  const t = await getT();
  const Icon = ICONS[milestone.kind];
  const done = !!milestone.achievedAt;
  return (
    <li className={`flex flex-col items-center gap-2 text-center ${fresh ? "motion-safe:animate-pop" : ""}`}>
      <span
        aria-hidden
        className={`flex size-16 items-center justify-center rounded-full ${
          done ? "bg-accent text-accent-foreground shadow-md shadow-accent/25" : "border-2 border-dashed border-border text-muted"
        }`}
      >
        <Icon size={28} strokeWidth={done ? 2.5 : 2} />
      </span>
      <span className="text-sm font-semibold leading-tight">{t.achievements.name(milestone.kind, milestone.target)}</span>
      <span className="text-xs text-muted">{done ? t.achievements.reachedOn(fmtDay(t.intl, milestone.achievedAt!)) : t.achievements.notYet}</span>
    </li>
  );
}

/** Kort med den nærmeste milepæl og hvor langt man er */
export async function NextMilestoneCard({
  next,
  children,
}: {
  next: { milestone: Milestone; current: number; progress: number };
  children?: ReactNode;
}) {
  const t = await getT();
  const { milestone, current } = next;
  const Icon = ICONS[milestone.kind];
  const progressText = t.achievements.progress(milestone.kind, current, milestone.target);
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-center gap-4">
        <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-accent/60 text-accent-text">
          <Icon size={26} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">{t.achievements.next}</p>
          <p className="font-heading text-2xl font-bold leading-tight">{t.achievements.name(milestone.kind, milestone.target)}</p>
        </div>
      </div>
      <ProgressBar value={next.progress} label={progressText} />
      <p className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="font-semibold tabular-nums">{progressText}</span>
        <span className="text-muted">{t.achievements.how(milestone.kind, milestone.target)}</span>
      </p>
      {children}
    </div>
  );
}
