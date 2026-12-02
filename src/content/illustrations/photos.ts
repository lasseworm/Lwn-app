/**
 * Rigtige illustrationer (start/slut i ét billede, 1376 × 768) i public/illustrations/<slug>.jpg.
 * Findes der et billede, vises det i stedet for stregtegningen.
 */
export const illustrationPhotos: Record<string, { src: string; width: number; height: number }> = {
  machine_chest_press: { src: "/illustrations/machine_chest_press.jpg", width: 1376, height: 768 },
  machine_leg_press: { src: "/illustrations/machine_leg_press.jpg", width: 1376, height: 768 },
  machine_leg_extension: { src: "/illustrations/machine_leg_extension.jpg", width: 1376, height: 768 },
};
