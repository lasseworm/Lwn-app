import type { RestAdvice } from "@/lib/training/recovery";
import { getT } from "@/i18n/server";


/** Råd om hvile, når næste pas rammer de samme muskler som sidste pas for under 48 timer siden */
export async function RestNotice({ advice, alternative }: { advice: RestAdvice; alternative?: string | null }) {
  const t = await getT();
  const groups = t.list(advice.groups.map((g) => t.program.muscleGroups[g] ?? g));
  return (
    <div role="status" className="space-y-1 rounded-2xl border border-accent/50 bg-accent/10 p-4">
      <p className="text-base font-bold">{t.program.restTitle}</p>
      <p className="text-sm">{t.program.restText(groups, t.restWhen(advice.readyAt))}</p>
      {alternative ? (
        <p className="text-sm font-semibold">{t.program.restAlternative(alternative)}</p>
      ) : (
        <p className="text-sm text-muted">{t.program.restAnyway}</p>
      )}
    </div>
  );
}
