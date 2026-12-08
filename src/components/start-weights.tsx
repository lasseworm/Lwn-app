import { exerciseName, type Dictionary } from "@/i18n";
import type { StartWeightRow } from "@/lib/training/onboarding-data";

/** Liste over startvægte fra opstarten (foreløbig / bekræftet) */
export function StartWeightList({ rows, t }: { rows: StartWeightRow[]; t: Dictionary }) {
  if (rows.length === 0) return <p className="text-base text-muted">{t.opstart.startWeightsEmpty}</p>;
  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
      {rows.map((r) => (
        <li key={`${r.exerciseId}|${r.equipmentId}`} className="flex items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">{exerciseName(t, r.exercise)}</span>
            <span className={`block text-sm ${r.confidence === "bekraeftet" ? "text-accent-text" : "text-muted"}`}>
              {t.opstart.confidence[r.confidence]}
            </span>
          </span>
          <span className="shrink-0 text-lg font-bold tabular-nums">{formatStartValue(t, r.kind, r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export const formatStartValue = (t: Dictionary, kind: "kg" | "seconds" | "reps", value: number) =>
  kind === "kg" && value === 0 ? t.workout.bodyweight : t.opstart.value[kind](value.toLocaleString(t.intl, { maximumFractionDigits: 2 }));
