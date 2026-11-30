import type { RestAdvice } from "@/lib/training/recovery";
import { t } from "@/i18n";

const listDa = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} og ${items[items.length - 1]}`;

/** "tirsdag kl. 18.00" i dansk tid (serveren kører i UTC) */
const whenDa = (d: Date) =>
  d.toLocaleString("da-DK", { timeZone: "Europe/Copenhagen", weekday: "long", hour: "2-digit", minute: "2-digit" }).replace(" ", " kl. ");

/** Råd om hvile, når næste pas rammer de samme muskler som sidste pas for under 48 timer siden */
export function RestNotice({ advice, alternative }: { advice: RestAdvice; alternative?: string | null }) {
  const groups = listDa(advice.groups.map((g) => t.program.muscleGroups[g] ?? g));
  return (
    <div role="status" className="space-y-1 rounded-2xl border border-accent/50 bg-accent/10 p-4">
      <p className="text-base font-bold">{t.program.restTitle}</p>
      <p className="text-sm">{t.program.restText(groups, whenDa(advice.readyAt))}</p>
      {alternative ? (
        <p className="text-sm font-semibold">{t.program.restAlternative(alternative)}</p>
      ) : (
        <p className="text-sm text-muted">{t.program.restAnyway}</p>
      )}
    </div>
  );
}
