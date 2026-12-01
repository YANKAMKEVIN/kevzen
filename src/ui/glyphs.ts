/** Signe de chaque lumière, dessiné dans sa pastille : la lumière ne se reconnaît jamais à la couleur seule. */
import type { MoodKey } from '../core/config';

export interface MoodGlyph {
  /** Tracé dans une boîte de 24 × 24. */
  d: string;
  /** Encre lisible sur la pastille : sombre sur les lumières claires, claire sur les sombres. */
  ink: 'sombre' | 'clair';
}

export const MOOD_GLYPHS: Record<MoodKey, MoodGlyph> = {
  // soleil qui se lève : demi-disque sur l'horizon, rayons vers le haut
  aube: { d: 'M3 17h18M7 17a5 5 0 0 1 10 0M12 5v3M5.5 8.5l2 2M18.5 8.5l-2 2', ink: 'sombre' },
  // plein soleil : disque et huit rayons
  midi: { d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4', ink: 'sombre' },
  // soleil qui se couche : demi-disque sans rayons, reflets sous l'horizon
  soir: { d: 'M3 13h18M8 13a4 4 0 0 1 8 0M6 17h12M9 21h6', ink: 'clair' },
  // croissant de lune
  nuit: { d: 'M17 15.5A7 7 0 0 1 9.5 5a7 7 0 1 0 7.5 10.5z', ink: 'clair' },
};
