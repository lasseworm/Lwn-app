/**
 * Rigtige illustrationer (start/slut i ét billede, 1376 × 768) i public/illustrations/<slug>.jpg.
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
};
