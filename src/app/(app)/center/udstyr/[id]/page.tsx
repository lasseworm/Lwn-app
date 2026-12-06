import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink, Button, ButtonLink, Card, StatusBadge } from "@/components/ui";
import { requireUser } from "@/lib/gyms";
import { PHOTO_BUCKET } from "@/lib/ai/photo";
import { validWeights } from "@/lib/equipment/weights";
import { exerciseName, machineName, muscleName } from "@/i18n";
import { getT } from "@/i18n/server";
import { confirmEquipment, reportEquipment, setEquipmentRemoved } from "../../actions";
import { EditWeightsForm } from "./edit-weights-form";
import { PhotoControls } from "./photo-controls";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Check } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.gym.title };
}

const fmtKg = (intl: string, n: number) => n.toLocaleString(intl, { maximumFractionDigits: 2 });

export default async function EquipmentPage(props: PageProps<"/center/udstyr/[id]">) {
  const t = await getT();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const justAdded = sp.ny === "1";
  // Vist efter tilføjelse – også når en eksisterende maskine blev valgt i guiden
  const fromWizard = justAdded || sp.valgt === "1";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await requireUser();

  const { data: e } = await supabase
    .from("gym_equipment")
    .select(
      "id, gym_id, custom_name, photo_path, status, confirmations, added_by, updated_at, weight_step_kg, extra_plate_kg, min_weight_kg, max_weight_kg, gyms(name, created_by), machine_types(slug, name, category, primary_muscles, is_multipurpose, exercises(slug, name, primary_muscles))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();

  const { data: myVote } = await supabase
    .from("equipment_confirmations")
    .select("vote")
    .eq("equipment_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  let photoUrl: string | null = null;
  if (e.photo_path) {
    const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(e.photo_path, 3600);
    photoUrl = data?.signedUrl ?? null;
  }

  const mt = e.machine_types;
  const exercises = (mt?.exercises ?? []).map((x) => ({ ...x, name: exerciseName(t, x) })).sort((a, b) => a.name.localeCompare(b.name, t.intl));
  // Alle muskler maskinen træner: maskintypens egne først, derefter dem fra de øvrige øvelser
  const muscles = [...new Set([...(mt?.primary_muscles ?? []), ...exercises.flatMap((x) => x.primary_muscles ?? [])])];
  const status = e.status ?? "pending";
  const removed = status === "removed";
  // Kun andre end den, der tilføjede maskinen, kan bekræfte den
  const addedByMe = e.added_by === user.id;
  // Eget foto kan skiftes/drejes; mangler maskinen et foto, kan alle tilføje et
  const canChangePhoto = !removed && !!e.gym_id && (addedByMe || !e.photo_path);
  const canConfirm = !removed && !addedByMe && myVote?.vote !== "confirm";
  const weights = validWeights(e);

  return (
    <main className="space-y-5">
      <BackLink href="/center" label={e.gyms?.name ?? t.gym.title} />

      {justAdded && (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-accent/50 bg-accent/15 p-4 text-sm">
          <Check aria-hidden size={18} strokeWidth={3} className="mt-0.5 shrink-0 text-accent-text" />
          {t.equipment.savedPending}
        </p>
      )}

      {fromWizard && (
        <div className="grid gap-2 sm:grid-cols-2">
          <ButtonLink href="/center/tilfoej">{t.equipment.addAnother}</ButtonLink>
          <ButtonLink href="/hjem" variant="secondary">
            {t.equipment.toHome}
          </ButtonLink>
        </div>
      )}

      {(photoUrl || canChangePhoto) && (
        <PhotoControls
          equipmentId={e.id}
          gymId={e.gym_id ?? ""}
          photoUrl={photoUrl}
          alt={mt ? machineName(t, mt) : ""}
          canChange={canChangePhoto}
        />
      )}

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold uppercase tracking-widest text-muted">
            {t.categories[mt?.category ?? ""] ?? mt?.category}
          </span>
          <StatusBadge status={status} label={t.equipment.status[status]} />
        </div>
        <h1 className="mt-1 text-3xl font-black tracking-tight">{mt ? machineName(t, mt) : ""}</h1>
        {e.custom_name && <p className="mt-1 text-base text-muted">{e.custom_name}</p>}
        <p className="mt-1 text-sm text-muted">
          {muscles.length > 0 && `${muscles.map((m) => muscleName(t, m)).join(", ")} · `}
          {t.equipment.confirmations(e.confirmations ?? 0)}
        </p>
        {mt && (
          <Link href={`/katalog/${mt.slug}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-2">
            {t.equipment.seeInstructions}
          </Link>
        )}
      </header>

      {exercises.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold">{t.equipment.exercisesTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.equipment.exercisesHint(exercises.length)}</p>
          <ul className="mt-2 divide-y divide-border">
            {exercises.map((x) => (
              <li key={x.slug} className="py-3">
                <span className="block text-base font-semibold">{x.name}</span>
                <span className="block text-sm text-muted">{(x.primary_muscles ?? []).map((m) => muscleName(t, m)).join(", ")}</span>
                <ExerciseIllustration slug={x.slug} className="mt-2 max-w-xs" />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="text-lg font-bold">{t.equipment.detailWeights}</h2>
        {e.weight_step_kg ? (
          <>
            <p className="mt-1 text-base">
              {t.equipment.stepSummary(fmtKg(t.intl, e.weight_step_kg), e.extra_plate_kg ? fmtKg(t.intl, e.extra_plate_kg) : null)}
            </p>
            <p className="mt-2 text-sm text-muted">
              {weights.slice(0, 12).map((n) => fmtKg(t.intl, n)).join(" · ")}
              {weights.length > 12 ? " …" : ""} kg
            </p>
          </>
        ) : (
          <p className="mt-1 text-base text-muted">{t.equipment.noWeights}</p>
        )}
        {!removed && (
          <details className="mt-4">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold underline underline-offset-2">
              {t.equipment.editWeights}
            </summary>
            <EditWeightsForm equipment={e} />
          </details>
        )}
      </Card>

      {!removed && (
        <Card className="space-y-4">
          {canConfirm ? (
            <form action={confirmEquipment}>
              <input type="hidden" name="id" value={e.id} />
              <Button type="submit">{t.equipment.confirm}</Button>
            </form>
          ) : (
            <p className="text-base text-muted">
              {myVote?.vote === "confirm" ? t.equipment.confirmed : addedByMe && status === "pending" ? t.equipment.waitingForOthers : null}
            </p>
          )}
          <details>
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold underline underline-offset-2">
              {t.equipment.report}
            </summary>
            <form action={reportEquipment} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={e.id} />
              <textarea
                name="note"
                maxLength={300}
                rows={3}
                placeholder={t.equipment.reportPlaceholder}
                className="block w-full rounded-2xl border border-border bg-surface p-4 text-base outline-none focus:border-accent-text"
              />
              <Button type="submit" variant="secondary">
                {t.equipment.sendReport}
              </Button>
            </form>
          </details>
        </Card>
      )}

      <form action={setEquipmentRemoved}>
        <input type="hidden" name="id" value={e.id} />
        <input type="hidden" name="removed" value={removed ? "0" : "1"} />
        <ConfirmSubmit
          variant="secondary"
          className={removed ? "" : "text-danger"}
          confirmText={removed ? undefined : t.equipment.removeConfirm}
        >
          {removed ? t.equipment.restore : t.equipment.remove}
        </ConfirmSubmit>
      </form>
    </main>
  );
}
