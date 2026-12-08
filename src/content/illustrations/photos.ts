/**
 * Rigtige illustrationer (start/slut i ét billede, ca. 1376 × 768) i public/illustrations/<slug>.jpg.
 * Findes der et billede, vises det i stedet for stregtegningen.
 */
export const illustrationPhotos: Record<string, { src: string; width: number; height: number }> = {
  machine_chest_press: { src: "/illustrations/machine_chest_press.jpg", width: 1376, height: 768 },
  machine_leg_press: { src: "/illustrations/machine_leg_press.jpg", width: 1376, height: 768 },
  machine_leg_extension: { src: "/illustrations/machine_leg_extension.jpg", width: 1376, height: 768 },
  machine_shoulder_press: { src: "/illustrations/machine_shoulder_press.jpg", width: 1376, height: 768 },
  machine_lat_pulldown: { src: "/illustrations/machine_lat_pulldown.jpg", width: 1376, height: 768 },
  machine_seated_leg_curl: { src: "/illustrations/machine_seated_leg_curl.jpg", width: 1376, height: 768 },
  // Siddende roning: samme billede til roning i maskine og i kabeltårn (samme bevægelse)
  machine_seated_row: { src: "/illustrations/machine_seated_row.jpg", width: 1376, height: 768 },
  cable_row: { src: "/illustrations/machine_seated_row.jpg", width: 1376, height: 768 },
  mat_glute_bridge: { src: "/illustrations/mat_glute_bridge.jpg", width: 1344, height: 756 },
  db_goblet_squat: { src: "/illustrations/db_goblet_squat.jpg", width: 1344, height: 756 },
  db_romanian_deadlift: { src: "/illustrations/db_romanian_deadlift.jpg", width: 1344, height: 756 },
  bb_romanian_deadlift: { src: "/illustrations/bb_romanian_deadlift.jpg", width: 1344, height: 756 },
  db_split_squat: { src: "/illustrations/db_split_squat.jpg", width: 1344, height: 756 },
  bb_back_squat: { src: "/illustrations/bb_back_squat.jpg", width: 1344, height: 756 },
  db_bench_press: { src: "/illustrations/db_bench_press.jpg", width: 1344, height: 756 },
  bb_bench_press: { src: "/illustrations/bb_bench_press.jpg", width: 1344, height: 756 },
};
