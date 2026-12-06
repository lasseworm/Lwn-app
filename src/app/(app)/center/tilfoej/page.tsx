import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/ui";
import { getActiveGym } from "@/lib/gyms";
import { aiMode } from "@/lib/ai/config";
import { machineName } from "@/i18n";
import { getT } from "@/i18n/server";
import { AddEquipmentWizard } from "./wizard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.equipment.addTitle };
}

export default async function AddEquipmentPage() {
  const t = await getT();
  const { supabase, gym } = await getActiveGym();
  if (!gym) redirect("/center/find");

  const [{ data: catalog }, { data: existing }] = await Promise.all([
    supabase
      .from("machine_types")
      .select("id, slug, name, category, is_multipurpose, primary_muscles")
      .order("name"),
    supabase
      .from("gym_equipment")
      .select("id, machine_type_id, custom_name, photo_path, updated_at")
      .eq("gym_id", gym.id)
      .neq("status", "removed"),
  ]);

  return (
    <main className="space-y-5">
      <BackLink href="/center" label={gym.name} />
      <h1 className="text-3xl font-black tracking-tight">{t.equipment.addTitle}</h1>
      <AddEquipmentWizard
        gymId={gym.id}
        mode={aiMode()}
        catalog={(catalog ?? [])
          .map((m) => ({ ...m, name: machineName(t, m), primary_muscles: m.primary_muscles ?? [], is_multipurpose: !!m.is_multipurpose }))
          .sort((a, b) => a.name.localeCompare(b.name, t.intl))}
        existing={existing ?? []}
      />
    </main>
  );
}
