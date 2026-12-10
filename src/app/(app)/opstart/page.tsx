import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, ButtonLink, Card } from "@/components/ui";
import { StartWeightList } from "@/components/start-weights";
import { requireUser } from "@/lib/gyms";
import { loadActiveProgram, openWorkout } from "@/lib/training/data";
import { ONBOARDING } from "@/lib/training/onboarding";
import { joinList, loadOnboarding, loadStartWeightRows, missingConfirmed } from "@/lib/training/onboarding-data";
import { getT } from "@/i18n/server";
import { GenerateForm } from "../program/generate-form";
import { beginOnboarding, finishOnboardingNow, skipOnboarding, startOnboardingVisit } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.opstart.title };
}

export default async function OnboardingPhasePage(props: PageProps<"/opstart">) {
  const t = await getT();
  const sp = await props.searchParams;
  const { supabase, user } = await requireUser();

  const [{ data: profile }, onb, program, open] = await Promise.all([
    supabase.from("profiles").select("experience_level, sessions_per_week, active_gym_id").eq("id", user.id).maybeSingle(),
    loadOnboarding(supabase, user.id),
    loadActiveProgram(supabase, user.id),
    openWorkout(supabase, user.id),
  ]);
  if (!profile?.experience_level) redirect("/onboarding");
  if (!profile.active_gym_id) redirect("/center/find");
  if (onb?.status === "skipped" || (program && onb?.status !== "active")) redirect("/program");

  const { count: equipmentCount } = await supabase
    .from("gym_equipment")
    .select("id", { count: "exact", head: true })
    .eq("gym_id", profile.active_gym_id)
    .neq("status", "removed");
  if ((equipmentCount ?? 0) === 0) redirect("/program");

  // ------------------------------------------------------------------ Spørgsmål / intro
  if (!onb) {
    const beginner = profile.experience_level === "beginner";
    return (
      <Main title={t.opstart.title}>
        {beginner ? (
          <Card className="space-y-4">
            <p className="text-lg leading-relaxed">{t.opstart.intro}</p>
            <How t={t} />
            <form action={beginOnboarding}>
              <Button type="submit">
                {t.opstart.begin}
                <ArrowRight aria-hidden size={20} />
              </Button>
            </form>
            <form action={skipOnboarding}>
              <button type="submit" className="min-h-11 w-full text-sm font-semibold text-muted underline underline-offset-2">
                {t.opstart.skipLink}
              </button>
            </form>
          </Card>
        ) : (
          <Card className="space-y-4">
            <h2 className="text-2xl font-bold">{t.opstart.question}</h2>
            <p className="text-base leading-relaxed">{t.opstart.questionText}</p>
            <form action={skipOnboarding}>
              <Button type="submit">{t.opstart.answerYes}</Button>
            </form>
            <form action={beginOnboarding}>
              <Button type="submit" variant="secondary">
                {t.opstart.answerNo}
              </Button>
            </form>
          </Card>
        )}
      </Main>
    );
  }

  const rows = await loadStartWeightRows(supabase, user.id);

  // ------------------------------------------------------------------ Færdig: "Du har fundet dit niveau"
  if (onb.status === "completed") {
    return (
      <Main title={t.opstart.doneTitle}>
        <p className="-mt-2 text-lg leading-relaxed">{t.opstart.doneText}</p>
        <p className="text-sm font-semibold text-muted">{t.opstart.visitsDone(onb.visits_completed)}</p>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.opstart.startWeightsTitle}</h2>
          <StartWeightList rows={rows} t={t} />
        </section>
        <Card>
          <GenerateForm sessions={profile.sessions_per_week ?? 3} label={t.opstart.startFirstBlock} />
        </Card>
      </Main>
    );
  }

  // ------------------------------------------------------------------ I gang
  const visit = Math.min(onb.visits_completed + 1, onb.max_visits);
  // Forlænget efter 6 besøg: forklar hvorfor, og lad brugeren gå videre selv
  const extra = onb.visits_completed >= ONBOARDING.defaultVisits;
  const missing = extra ? await missingConfirmed(supabase, user.id, profile.active_gym_id) : [];
  return (
    <Main title={t.opstart.visitOf(visit, onb.max_visits)}>
      {extra && (
        <Card className="space-y-3 border-accent/60">
          <h2 className="text-xl font-bold">{t.opstart.extraTitle}</h2>
          <p className="text-base leading-relaxed">{t.opstart.extraText(joinList(missing.map((c) => t.opstart.movement[c]), t.opstart.and))}</p>
          <p className="text-base leading-relaxed text-muted">{t.opstart.extraOr}</p>
          <form action={finishOnboardingNow}>
            <Button type="submit" variant="secondary">
              {t.opstart.finishNow}
            </Button>
          </form>
        </Card>
      )}
      {sp.mangler === "1" && (
        <Card className="space-y-4 border-accent/60">
          <p role="status" className="text-base">
            {t.opstart.noMachines}
          </p>
          <ButtonLink href="/center/tilfoej" variant="secondary">
            {t.gym.addMachine}
          </ButtonLink>
          <form action={skipOnboarding}>
            <Button type="submit" variant="secondary">
              {t.opstart.answerYes}
            </Button>
          </form>
        </Card>
      )}
      <Card className="space-y-4">
        {onb.visits_completed === 0 && <p className="text-lg leading-relaxed">{t.opstart.intro}</p>}
        <How t={t} />
        {open ? (
          <ButtonLink href={`/traening/${open.id}`}>
            {t.workout.resume}
            <ArrowRight aria-hidden size={20} />
          </ButtonLink>
        ) : (
          <form action={startOnboardingVisit}>
            <Button type="submit">
              {t.opstart.startVisit(visit)}
              <ArrowRight aria-hidden size={20} />
            </Button>
          </form>
        )}
      </Card>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.opstart.startWeightsTitle}</h2>
        <StartWeightList rows={rows} t={t} />
      </section>
      {onb.visits_completed === 0 && (
        <form action={skipOnboarding}>
          <button type="submit" className="min-h-11 w-full text-sm font-semibold text-muted underline underline-offset-2">
            {t.opstart.skipLink}
          </button>
        </form>
      )}
    </Main>
  );
}

function How({ t }: { t: Awaited<ReturnType<typeof getT>> }) {
  return (
    <div>
      <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">{t.opstart.howTitle}</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-base leading-relaxed">
        {t.opstart.how.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">{t.opstart.passendeHint}</p>
    </div>
  );
}

function Main({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="space-y-5">
      <h1 className="text-4xl font-black tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
