/** Premier geste guidé : une main montre comment ratisser, jusqu'au premier trait du joueur.
 * On retient qu'il a été fait sous une clé à part : les réglages versionnés ne changent pas de format. */
import { type KVStore, safeGet, safeSet } from './store';

export const COACH_KEY = 'kevzen.guide';

/** Faut-il montrer la main ? Oui tant qu'aucun trait n'a jamais été fait sur cet appareil.
 * Un jardin repris (gardé automatiquement) prouve que le joueur sait déjà ratisser. */
export function needsCoach(store: KVStore | null, resumed: boolean): boolean {
  return !resumed && safeGet(store, COACH_KEY) === null;
}

/** Le premier trait est fait : la main ne reviendra plus. false si le stockage refuse. */
export function markCoached(store: KVStore | null): boolean {
  return safeSet(store, COACH_KEY, '1');
}
