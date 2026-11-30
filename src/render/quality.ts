/**
 * Qualité automatique (appli Android) : si les images arrivent trop lentement, la toile baisse de
 * résolution (2 → 1,5 → 1). Le jardin, ses gestes et sa sauvegarde ne changent pas, seule la finesse
 * du dessin. Dans le navigateur, elle reste coupée.
 */
export const quality = { auto: false, sum: 0, n: 0 };

/** Image moyenne au-delà de laquelle la résolution baisse (≈ 36 images/s). */
export const SLOW_MS = 28;

/** Plafond de résolution suivant, d'après la durée moyenne d'une image (le même s'il n'y a rien à changer). */
export function nextCap(avgMs: number, cap: number): number {
  if (avgMs <= SLOW_MS || cap <= 1) return cap;
  return cap > 1.5 ? 1.5 : 1;
}

/** Compte une image ; toutes les ~2 s, rend le nouveau plafond s'il baisse, sinon null. */
export function trackFrame(ms: number, cap: number): number | null {
  if (!quality.auto || ms <= 0 || ms > 1000) return null;
  quality.sum += ms; quality.n++;
  if (quality.sum < 2000 && quality.n < 120) return null;
  const next = nextCap(quality.sum / quality.n, cap);
  quality.sum = 0; quality.n = 0;
  return next < cap ? next : null;
}
