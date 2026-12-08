import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Image from "next/image";
import { Button, ButtonLink, Card } from "@/components/ui";
import { dayMuscles, lastFinishedSession, loadActiveProgram, nextProgramDay, openWorkout } from "@/lib/training/data";
import { restAdvice, restFriendlyDay } from "@/lib/training/recovery";
import { RestNotice } from "@/components/rest-notice";
import { createProgram, startWorkout } from "../program/actions";
import { snoozeReview } from "../profil/actions";
import { percentChange, periodRanges, shouldOfferProgramReview, summarize, trainingHours } from "@/lib/training/stats";
import { computeAchievements, nextMilestone } from "@/lib/training/achievements";
import { loadHistory } from "@/lib/training/history";
import { NextMilestoneCard } from "@/components/achievements";
import { tipOfTheDay, tipsFor } from "@/content/tips";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ChevronRight, Clock, Dumbbell, Lightbulb, Settings, Trophy, type LucideIcon } from "lucide-react";
import { ReviewForm } from "./review-form";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { proVisibleFor } from "@/lib/pro-access";
import { loadOnboarding } from "@/lib/training/onboarding-data";
import { loadActiveBlock } from "@/lib/training/block-data";
import { BlockProgress } from "@/components/block-progress";
import { startOnboardingVisit } from "../opstart/actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.nav.home };
}

/** Kun fornavnet i velkomsten ("Lasse Worm Frost-Nielsen" → "Lasse") */
const firstName = (name?: string | null) => name?.trim().split(/\s+/)[0] || null;

export default async function HomePage() {
  const t = await getT();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, machineTypes, exercises] = await Promise.all([
    supabase.from("profiles").select("display_name, experience_level, sessions_per_week, program_review_snoozed_until, active_gym_id, gyms!profiles_active_gym_id_fkey(id, name, city)").eq("id", user.id).maybeSingle(),
    supabase.from("machine_types").select("id", { count: "exact", head: true }),
    supabase.from("exercises").select("id", { count: "exact", head: true }),
  ]);

  const gym = profile?.gyms ?? null;
  const equipmentCount = gym
    ? (
        await supabase
          .from("gym_equipment")
          .select("id", { count: "exact", head: true })
          .eq("gym_id", gym.id)
          .neq("status", "removed")
      ).count ?? 0
    : 0;

  const [program, open, block] = await Promise.all([loadActiveProgram(supabase, user.id, t), openWorkout(supabase, user.id), loadActiveBlock(supabase, user.id)]);
  const next = program ? await nextProgramDay(supabase, user.id, program.days) : null;
  const last = next && !open ? await lastFinishedSession(supabase, user.id) : null;
  const advice = next ? restAdvice(last, dayMuscles(next)) : null;
  const restDay =
    advice && next && program
      ? restFriendlyDay(last, program.days.map((d) => ({ ...d, muscles: dayMuscles(d) })), next.id)
      : null;
  const onboarded = !!profile?.experience_level;
  // Opstartsfasen: før der er et program (og når den ikke er sprunget over)
  const onb = !program && onboarded && gym && equipmentCount > 0 ? await loadOnboarding(supabase, user.id) : null;
  const inOnboarding = !program && onboarded && !!gym && equipmentCount > 0 && onb?.status !== "skipped";
  const onbVisit = onb ? Math.min(onb.visits_completed + 1, onb.max_visits) : 1;

  // 12-ugers-spørgsmålet (byggeplan 3.5)
  const now = new Date();
  let offerReview = false;
  if (program?.generated_at) {
    const { count } = await supabase
      .from("workouts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("finished_at", "is", null)
      .gte("finished_at", program.generated_at);
    offerReview = shouldOfferProgramReview({
      programGeneratedAt: program.generated_at,
      sessionsPerWeek: program.sessions_per_week ?? profile?.sessions_per_week ?? null,
      finishedSinceProgram: count ?? 0,
      snoozedUntil: profile?.program_review_snoozed_until ?? null,
      now,
    });
  }
  const tip = tipOfTheDay(now, tipsFor(await getLocale()).tips);

  // Din fremgang: pas i alt, træningstid i alt og løftet vægt de seneste 30 dage mod de 30 før,
  // plus næste milepæl, så man kan se, at man kommer videre
  const history = await loadHistory(supabase, user.id, t);
  const done = history.workouts;
  const { current, previous } = periodRanges("month", now);
  const hasRecent = done.some((w) => new Date(w.finished_at) > previous.from);
  const volumeChange = hasRecent
    ? percentChange(
        summarize(done, history.sets, current, null).volumeKg,
        summarize(done, history.sets, previous, null).volumeKg,
      )
    : null;
  const nextGoal = nextMilestone(computeAchievements(done, history.sets, now));
  const stats: { icon: LucideIcon; value: string; label: string }[] = [
    { icon: CalendarCheck, value: String(done.length), label: t.home.statWorkouts },
    { icon: Clock, value: t.home.hoursValue(trainingHours(done)), label: t.home.statHours },
    {
      icon: Trophy,
      value: volumeChange === null ? "–" : (volumeChange / 100).toLocaleString(t.intl, { style: "percent", signDisplay: "exceptZero" }),
      label: t.home.statVolume,
    },
  ];

  // Din plan: uge regnes fra programmets start, dag = placering i programmet
  const planDay = open ? program?.days.find((d) => d.id === open.program_day_id) ?? null : next;
  // Uge regnes i træningsuger i forløbet (uger uden træning forlænger bare forløbet)
  const planWeek = block?.state.currentWeek ?? 1;
  const planDayNumber = planDay && program ? program.days.findIndex((d) => d.id === planDay.id) + 1 : 0;
  const returning = done.length > 0;

  return (
    <main className="space-y-6">
      <header className="flex items-center gap-3">
        <Image src="/brand/icon-192.png" alt={`${t.app.name} – ${t.app.fullName}`} width={56} height={56} loading="eager" className="size-14 rounded-2xl" />
        <p className="border-l border-border pl-3 font-heading text-sm font-bold uppercase leading-tight tracking-wide">
          Learn. Workout.
          <br />
          Never Quit.
        </p>
        <Link
          href="/profil"
          aria-label={t.home.settings}
          className="ml-auto inline-flex size-11 items-center justify-center rounded-xl text-muted hover:text-foreground"
        >
          <Settings aria-hidden size={24} />
        </Link>
      </header>

      {/* Hero: foto med mørk toning, så teksten altid kan læses (ens i lys og mørk tilstand) */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-hero px-5 pb-4 pt-36 text-white">
        {/* Billedet fylder lige så meget som før kortet blev lavere: det går 84px ud over kortet (40 top, 44 bund) og beskæres af overflow-hidden */}
        <div aria-hidden className="absolute inset-x-0 -bottom-11 -top-10 -z-20">
          <Image
            src="/images/home-hero.jpg"
            alt=""
            fill
            sizes="(max-width: 448px) 100vw, 448px"
            loading="eager"
            fetchPriority="high"
            className="object-cover object-[50%_15%]"
          />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-hero via-hero/75 to-hero/10" />

        <h1 className="text-4xl font-extrabold leading-tight">
          {returning ? t.home.welcomeBack(firstName(profile?.display_name)) : t.home.welcomeNew(firstName(profile?.display_name))}
        </h1>
        <p className="mt-1 text-lg text-hero-soft">{returning ? t.home.heroSub : t.home.heroSubNew}</p>

        <div className="mt-5">
          {open ? (
            <ButtonLink href={`/traening/${open.id}`} className="shadow-lg shadow-accent/20">
              {t.workout.resume}
              <ArrowRight aria-hidden size={20} />
            </ButtonLink>
          ) : inOnboarding && onb?.status === "active" ? (
            <form action={startOnboardingVisit}>
              <Button type="submit" className="shadow-lg shadow-accent/20">
                {t.opstart.startVisit(onbVisit)}
                <ArrowRight aria-hidden size={20} />
              </Button>
            </form>
          ) : inOnboarding ? (
            <ButtonLink href="/opstart" className="shadow-lg shadow-accent/20">
              {onb?.status === "completed" ? t.opstart.seeLevel : t.opstart.homeStart}
              <ArrowRight aria-hidden size={20} />
            </ButtonLink>
          ) : block?.state.done && next ? (
            <ButtonLink href="/forloeb" className="shadow-lg shadow-accent/20">
              {t.blocks.seeBlock}
              <ArrowRight aria-hidden size={20} />
            </ButtonLink>
          ) : next ? (
            <form action={startWorkout}>
              <input type="hidden" name="dayId" value={next.id} />
              <Button type="submit" className="shadow-lg shadow-accent/20">
                {t.workout.startNow}
                <ArrowRight aria-hidden size={20} />
              </Button>
            </form>
          ) : (
            <ButtonLink
              href={!onboarded ? "/onboarding" : !gym ? "/center/find" : equipmentCount === 0 ? "/center/tilfoej" : "/program"}
              className="shadow-lg shadow-accent/20"
            >
              {!onboarded ? t.workout.getStarted : !gym ? t.gym.chooseGym : equipmentCount === 0 ? t.gym.addMachine : t.program.generate}
              <ArrowRight aria-hidden size={20} />
            </ButtonLink>
          )}
        </div>
      </section>

      {offerReview && (
        <Card className="space-y-4 border-accent/60">
          <div>
            <h2 className="text-xl font-bold">{t.review.title}</h2>
            <p className="mt-1 text-base">{t.review.text}</p>
          </div>
          <ReviewForm action={createProgram} sessions={program?.sessions_per_week ?? profile?.sessions_per_week ?? 3} />
          <form action={snoozeReview}>
            <button type="submit" className="min-h-11 w-full text-sm font-semibold text-muted underline underline-offset-2">
              {t.review.snooze}
            </button>
          </form>
        </Card>
      )}

      <section aria-labelledby="plan-heading" className="space-y-3">
        <h2 id="plan-heading" className="text-2xl font-bold">
          {t.home.yourPlan}
        </h2>
        {block && program && <BlockProgress t={t} active={block} />}
        {planDay ? (
          <>
            <Link href="/program" className="flex min-h-20 items-center gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent/50">
              <Dumbbell aria-hidden size={32} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-bold">{planDay.name}</span>
                <span className="block text-sm text-muted">
                  {t.home.planWeekDay(planWeek, planDayNumber)} · {t.program.exercisesCount(planDay.program_exercises.length)}
                </span>
              </span>
              <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
            </Link>
            {advice && !open && <RestNotice advice={advice} alternative={restDay?.name} />}
          </>
        ) : inOnboarding ? (
          <Link href="/opstart" className="flex min-h-20 items-center gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent/50">
            <Dumbbell aria-hidden size={32} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{onb?.status === "active" ? t.opstart.visitOf(onbVisit, onb.max_visits) : t.opstart.homeTitle}</span>
              <span className="block text-sm text-muted">{onb?.status === "completed" ? t.opstart.homeDone : t.opstart.homeText}</span>
            </span>
            <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
          </Link>
        ) : (
          <Card>
            <p className="text-base leading-relaxed">
              {!onboarded ? t.program.needsProfile : !gym ? t.program.needsGym : equipmentCount === 0 ? t.program.needsEquipment : t.home.noProgramYet}
            </p>
          </Card>
        )}
      </section>

      <section aria-labelledby="progress-heading" className="space-y-3">
        <h2 id="progress-heading" className="text-2xl font-bold">
          {t.home.yourProgress}
        </h2>
        {returning ? (
          <>
            <Link href="/fremgang" className="grid grid-cols-3 gap-3">
              {stats.map(({ icon: Icon, value, label }) => (
                <span key={label} className="flex flex-col items-center rounded-2xl border border-border bg-surface px-2 py-4 text-center">
                  <Icon aria-hidden size={28} className="text-accent-text" />
                  <span className="mt-2 text-2xl font-extrabold tabular-nums">{value}</span>
                  <span className="text-sm text-muted">{label}</span>
                </span>
              ))}
            </Link>
            <p className="text-xs text-muted">{t.home.statVolumeHint}</p>
          </>
        ) : (
          <p className="text-base text-muted">{t.achievements.homeEmpty}</p>
        )}
        {nextGoal && (
          <Link href="/fremgang" className="block rounded-2xl hover:opacity-95">
            <NextMilestoneCard next={nextGoal} />
          </Link>
        )}
      </section>

      <h2 className="pt-2 text-2xl font-bold">{t.home.moreTitle}</h2>

      <Card className="border-accent/40">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-muted">
          <Lightbulb aria-hidden size={16} className="text-accent-text" />
          {t.tips.tipOfDay}
        </h2>
        <p className="mt-2 text-xl font-bold">{tip.title}</p>
        <p className="mt-1 text-base leading-relaxed">{tip.text}</p>
        <Link href="/tips" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-2">
          {t.tips.seeAll}
        </Link>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">{t.gym.title}</h2>
        {gym ? (
          <>
            <p className="mt-2 text-2xl font-black tracking-tight">{gym.name}</p>
            <p className="text-base text-muted">
              {gym.city} · {t.gym.equipmentCount(equipmentCount)}
            </p>
            <ButtonLink href="/center" variant="secondary" className="mt-5">
              {equipmentCount === 0 ? t.gym.addMachine : t.gym.title}
            </ButtonLink>
          </>
        ) : (
          <>
            <p className="mt-2 text-base">{t.gym.noGym}</p>
            <ButtonLink href="/center/find" className="mt-5">
              {t.gym.chooseGym}
            </ButtonLink>
          </>
        )}
      </Card>

      {proVisibleFor(user.email) && (
        <Card>
          <h2 className="text-lg font-bold">{t.pro.title}</h2>
          <p className="mt-1 text-base text-muted">{t.pro.homeCard}</p>
          <ButtonLink href="/pro" variant="secondary" className="mt-5">
            {t.pro.homeButton}
          </ButtonLink>
        </Card>
      )}

      <Card>
        <h2 className="text-lg font-bold">{t.home.catalogCard}</h2>
        <p className="mt-1 text-base text-muted">
          {t.home.catalogCount(machineTypes.count ?? 0, exercises.count ?? 0)}
        </p>
        <ButtonLink href="/katalog" variant="secondary" className="mt-5">
          {t.home.seeCatalog}
        </ButtonLink>
      </Card>
    </main>
  );
}
