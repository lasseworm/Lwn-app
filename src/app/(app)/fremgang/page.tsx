import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flame, Minus, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import { ButtonLink, Card } from "@/components/ui";
import { MilestoneBadge, NextMilestoneCard } from "@/components/achievements";
import { computeAchievements, MILESTONE_STEPS, nextMilestone, type Milestone, type MilestoneKind } from "@/lib/training/achievements";
import { loadHistory } from "@/lib/training/history";
import { LineChart } from "@/components/line-chart";
import { requireUser } from "@/lib/gyms";
import {
  exerciseSeries,
  percentChange,
  periodRanges,
  records,
  recordsInRange,
  summarize,
  type PeriodKey,
} from "@/lib/training/stats";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.progress.title };
}

const PERIODS: PeriodKey[] = ["week", "month", "half", "year"];
const fmtKg = (intl: string, n: number) => n.toLocaleString(intl, { maximumFractionDigits: 1 });
const fmtDate = (intl: string, iso: string) => new Date(iso).toLocaleDateString(intl, { day: "numeric", month: "short" });

export default async function ProgressPage(props: PageProps<"/fremgang">) {
  const t = await getT();
  const sp = await props.searchParams;
  const period: PeriodKey = PERIODS.includes(sp.periode as PeriodKey) ? (sp.periode as PeriodKey) : "month";
  const { supabase, user } = await requireUser();
  const now = new Date();

  const [{ data: profile }, { data: firstProgram }, history] = await Promise.all([
    supabase.from("profiles").select("sessions_per_week").eq("id", user.id).maybeSingle(),
    supabase.from("programs").select("generated_at").eq("user_id", user.id).order("generated_at").limit(1).maybeSingle(),
    loadHistory(supabase, user.id, t),
  ]);
  const { workouts, sets, names } = history;
  const ach = computeAchievements(workouts, sets, now);
  const next = nextMilestone(ach);

  if (workouts.length === 0) {
    // Tom tilstand: vis hvad der venter i stedet for en tom side
    const firsts = (Object.keys(MILESTONE_STEPS) as MilestoneKind[]).map((kind) => ach.milestones.find((m) => m.kind === kind)!);
    return (
      <main className="space-y-5">
        <h1 className="text-3xl font-black tracking-tight">{t.progress.title}</h1>
        <Card className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold">{t.achievements.emptyTitle}</h2>
            <p className="mt-1 text-base text-muted">{t.achievements.emptyText}</p>
          </div>
          <ButtonLink href="/program">
            {t.achievements.startFirst}
            <ArrowRight aria-hidden size={20} />
          </ButtonLink>
        </Card>
        <MilestoneGrid title={t.achievements.title} milestones={firsts} />
      </main>
    );
  }

  const { current, previous } = periodRanges(period, now);
  const plannedSince = firstProgram?.generated_at ? new Date(firstProgram.generated_at) : null;
  const cur = summarize(workouts, sets, current, profile?.sessions_per_week ?? null, plannedSince);
  const prev = summarize(workouts, sets, previous, profile?.sessions_per_week ?? null, plannedSince);

  const recs = records(workouts, sets).sort((a, b) => (names.get(a.exercise_id) ?? "").localeCompare(names.get(b.exercise_id) ?? "", t.intl));
  const fresh = new Set(recordsInRange(recs, current).map((r) => r.exercise_id));

  // Øvelser til grafen: flest pas først
  const countByExercise = new Map<string, number>();
  for (const id of new Set(sets.filter((s) => s.completed && !s.is_warmup).map((s) => `${s.workout_id}|${s.exercise_id}`)))
    countByExercise.set(id.split("|")[1], (countByExercise.get(id.split("|")[1]) ?? 0) + 1);
  const chartExercises = [...countByExercise.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const selected = typeof sp.ovelse === "string" && countByExercise.has(sp.ovelse) ? sp.ovelse : chartExercises[0];
  const series = selected ? exerciseSeries(workouts, sets, selected) : [];
  const bodyweight = series.every((p) => p.weight == null || p.weight === 0);
  const chartPoints = series.map((p) => ({
    date: p.date,
    value: bodyweight ? p.reps : (p.weight ?? 0),
    label: bodyweight ? `${p.reps} reps` : `${fmtKg(t.intl, p.weight ?? 0)} kg × ${p.reps}`,
  }));

  const href = (q: Record<string, string>) => `/fremgang?${new URLSearchParams({ periode: period, ...(selected ? { ovelse: selected } : {}), ...q })}`;

  return (
    <main className="space-y-5">
      <h1 className="text-3xl font-black tracking-tight">{t.progress.title}</h1>

      {/* Det man har opnået: uger i træk og rekorder */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-hero p-4 text-white">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-hero-muted">
            <Flame aria-hidden size={16} className="text-accent" />
            {t.achievements.streak}
          </p>
          <p className="mt-1 font-heading text-4xl font-extrabold tabular-nums">{ach.streak.current}</p>
          <p className="text-xs text-hero-muted">{t.achievements.streakBest(ach.streak.best)}</p>
        </div>
        <div className="rounded-2xl bg-hero p-4 text-white">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-hero-muted">
            <Trophy aria-hidden size={16} className="text-accent" />
            {t.achievements.records}
          </p>
          <p className="mt-1 font-heading text-4xl font-extrabold tabular-nums">{ach.totals.records}</p>
          <p className="text-xs text-hero-muted">{t.achievements.reachedCount(ach.milestones.filter((m) => m.achievedAt).length, ach.milestones.length)}</p>
        </div>
      </div>

      {next && <NextMilestoneCard next={next} />}

      {/* Siden start: første gang mod bedste nu */}
      <Card className="p-0">
        <div className="px-5 pt-5">
          <h2 className="text-lg font-bold">{t.achievements.sinceStart}</h2>
          <p className="text-sm text-muted">{ach.improvements.length > 0 ? t.achievements.sinceStartHint : t.achievements.sinceStartEmpty}</p>
        </div>
        {ach.improvements.length > 0 && (
          <ul className="mt-2 divide-y divide-border">
            {ach.improvements.slice(0, 6).map((imp) => {
              const fmt = (x: { weight: number | null; reps: number }) => (imp.bodyweight ? `${x.reps} reps` : `${fmtKg(t.intl, x.weight ?? 0)} kg`);
              return (
                <li key={imp.exercise_id} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">{names.get(imp.exercise_id)}</span>
                    <span className="block text-sm text-muted tabular-nums">
                      {fmt(imp.first)} → <span className="font-semibold text-foreground">{fmt(imp.best)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-sm font-bold text-accent-text tabular-nums">+{imp.pct} %</span>
                </li>
              );
            })}
          </ul>
        )}
        {ach.improvements.length === 0 && <div className="pb-5" />}
      </Card>

      {/* Periodevalg */}
      <nav aria-label={t.progress.periodLabel} className="grid grid-cols-4 gap-1 rounded-2xl bg-surface p-1">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={href({ periode: p })}
            aria-current={p === period ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold ${
              p === period ? "bg-brand text-brand-foreground" : "text-muted"
            }`}
          >
            {t.progress.periods[p]}
          </Link>
        ))}
      </nav>

      {/* Nøgletal med sammenligning */}
      <div className="grid grid-cols-2 gap-3">
        <StatTile label={t.progress.sessions} value={String(cur.sessions)} delta={percentChange(cur.sessions, prev.sessions)} period={period} />
        <StatTile label={t.progress.sets} value={String(cur.sets)} delta={percentChange(cur.sets, prev.sets)} period={period} />
        <StatTile
          label={t.progress.volume}
          value={cur.volumeKg >= 10_000 ? `${fmtKg(t.intl, cur.volumeKg / 1000)} t` : `${cur.volumeKg.toLocaleString(t.intl)} kg`}
          delta={percentChange(cur.volumeKg, prev.volumeKg)}
          period={period}
        />
        <StatTile
          label={t.progress.regularity}
          value={cur.regularity == null ? "–" : `${Math.round(cur.regularity * 100)} %`}
          hint={t.progress.regularityHint}
          delta={cur.regularity != null && prev.regularity != null ? Math.round((cur.regularity - prev.regularity) * 100) : null}
          deltaIsPoints
          period={period}
        />
      </div>

      {/* Graf pr. øvelse */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-lg font-bold">{selected ? names.get(selected) : t.progress.chartTitle}</h2>
          <p className="text-sm text-muted">{t.progress.chartHint}</p>
        </div>
        <nav aria-label={t.progress.chooseExercise} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {chartExercises.map((id) => (
            <Link
              key={id}
              href={href({ ovelse: id })}
              aria-current={id === selected ? "true" : undefined}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm font-semibold ${
                id === selected ? "border-accent bg-accent/15" : "border-border text-muted"
              }`}
            >
              {names.get(id)}
            </Link>
          ))}
        </nav>
        {chartPoints.length >= 2 ? (
          <>
            <LineChart points={chartPoints} unit={bodyweight ? "reps" : "kg"} title={names.get(selected!) ?? ""} />
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold underline underline-offset-2">
                {t.progress.showTable}
              </summary>
              <table className="mt-2 w-full text-sm tabular-nums">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="py-1 font-semibold">{t.progress.date}</th>
                    {!bodyweight && <th className="py-1 text-right font-semibold">{t.progress.weight}</th>}
                    <th className="py-1 text-right font-semibold">{t.progress.reps}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...series].reverse().map((p) => (
                    <tr key={p.date} className="border-t border-border">
                      <td className="py-1.5">{fmtDate(t.intl, p.date)}</td>
                      {!bodyweight && <td className="py-1.5 text-right">{fmtKg(t.intl, p.weight ?? 0)} kg</td>}
                      <td className="py-1.5 text-right">{p.reps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p className="text-sm text-muted">{t.progress.tooFew}</p>
        )}
      </Card>

      {/* Rekorder */}
      <Card className="p-0">
        <div className="px-5 pt-5">
          <h2 className="text-lg font-bold">{t.progress.records}</h2>
          {fresh.size > 0 && <p className="text-sm text-muted">{t.progress.newRecords(fresh.size)}</p>}
        </div>
        <ul className="mt-2 divide-y divide-border">
          {recs.map((r) => (
            <li key={r.exercise_id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-base font-semibold">
                  <span className="truncate">{names.get(r.exercise_id)}</span>
                  {fresh.has(r.exercise_id) && (
                    <span className="shrink-0 rounded-full border border-accent/50 bg-accent/15 px-2 py-0.5 text-xs font-semibold">
                      {t.progress.newBadge}
                    </span>
                  )}
                </span>
                <span className="block text-sm text-muted">
                  {r.heaviest
                    ? `${t.progress.heaviest}: ${fmtKg(t.intl, r.heaviest.weight)} kg × ${r.heaviest.reps}`
                    : `${t.progress.mostReps}: ${r.mostReps?.reps ?? 0}`}
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted">{fmtDate(t.intl, (r.heaviest ?? r.mostReps)!.date)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <MilestoneGrid
        title={t.achievements.title}
        milestones={(Object.keys(MILESTONE_STEPS) as MilestoneKind[]).flatMap((kind) => {
          // Alle nåede + den næste af hver slags, så listen ikke drukner i låste mål
          const all = ach.milestones.filter((m) => m.kind === kind);
          const reached = all.filter((m) => m.achievedAt);
          const upcoming = all.find((m) => !m.achievedAt);
          return upcoming ? [...reached, upcoming] : reached;
        })}
      />
    </main>
  );
}

function MilestoneGrid({ title, milestones }: { title: string; milestones: Milestone[] }) {
  return (
    <section aria-labelledby="milestones-heading" className="rounded-2xl border border-border bg-surface p-5">
      <h2 id="milestones-heading" className="text-lg font-bold">
        {title}
      </h2>
      <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5">
        {milestones.map((m) => (
          <MilestoneBadge key={`${m.kind}-${m.target}`} milestone={m} />
        ))}
      </ul>
    </section>
  );
}

async function StatTile({
  label,
  value,
  hint,
  delta,
  deltaIsPoints,
  period,
}: {
  label: string;
  value: string;
  hint?: string;
  delta: number | null;
  deltaIsPoints?: boolean;
  period: PeriodKey;
}) {
  const t = await getT();
  const vs = t.progress.vsPrevious[period];
  const Icon = delta == null ? null : delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const text =
    delta == null
      ? t.progress.newVsNothing(vs)
      : delta === 0
        ? t.progress.noChange(vs)
        : deltaIsPoints
          ? `${delta > 0 ? "+" : ""}${delta} %-point mod ${vs}`
          : t.progress.change(delta, vs);
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-black tracking-tight">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
      <p className="mt-2 flex items-start gap-1 text-xs text-muted">
        {Icon && <Icon aria-hidden size={14} className="mt-px shrink-0" />}
        {text}
      </p>
    </div>
  );
}
