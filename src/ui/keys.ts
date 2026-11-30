/** Clavier, partie pure (aucun DOM) : quel raccourci correspond à une touche, et comment le curseur
 * du jardin avance sous les flèches. Testé dans tests/unit/keys.test.ts. */

export type Shortcut = 'undo' | 'redo' | 'rake' | 'stone' | 'smooth' | 'auto' | 'new' | 'gallery';

/** Ce qu'on lit d'un KeyboardEvent (un objet simple suffit dans les tests). */
export interface KeyInput { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }

/** Raccourci du jardin pour cette touche, ou null.
 * - Annuler et Rétablir se répètent quand on garde la touche enfoncée ; les autres non
 *   (garder N enfoncé composait une trentaine de jardins par seconde, M faisait clignoter Méditer).
 * - Avec Ctrl, Cmd ou Alt, seules les combinaisons Annuler / Rétablir comptent : Ctrl+1 (onglet),
 *   Cmd+G (rechercher) ou Alt+N restent au navigateur et ne touchent pas au jardin. */
export function shortcutFor(e: KeyInput): Shortcut | null {
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.altKey) return null;
  if ((k === 'z' && e.shiftKey) || (k === 'y' && mod)) return 'redo';
  if (k === 'z') return 'undo';
  if (mod || e.repeat) return null;
  switch (k) {
    case '1': return 'rake';
    case '2': return 'stone';
    case '3': return 'smooth';
    case 'm': return 'auto';
    case 'n': return 'new';
    case 'g': return 'gallery';
    default: return null;
  }
}

/** Flèches tenues (et Maj pour avancer finement). */
export interface Held { left: boolean; right: boolean; up: boolean; down: boolean; fine: boolean }

/** Pixels par image (à 60 i/s) : rapide pour traverser le jardin, fin avec Maj pour viser une pierre. */
export const KEY_SPEED = 6;
export const KEY_SPEED_FINE = 1.5;

/** Flèche → direction tenue (les lettres restent des raccourcis) ; false si ce n'est pas une flèche. */
export function setArrow(h: Held, key: string, on: boolean): boolean {
  switch (key) {
    case 'ArrowLeft': h.left = on; return true;
    case 'ArrowRight': h.right = on; return true;
    case 'ArrowUp': h.up = on; return true;
    case 'ArrowDown': h.down = on; return true;
    default: return false;
  }
}

export const anyArrow = (h: Held): boolean => h.left !== h.right || h.up !== h.down;

/** Avance le point `p` d'une image selon les flèches tenues, sans sortir de [0, w] × [0, h].
 * Les diagonales vont à la même vitesse que les droites. Modifie `p` (aucune allocation). */
export function stepCursor(p: { x: number; y: number }, h: Held, dt: number, w: number, hgt: number): boolean {
  const dx = (h.right ? 1 : 0) - (h.left ? 1 : 0), dy = (h.down ? 1 : 0) - (h.up ? 1 : 0);
  if (dx === 0 && dy === 0) return false;
  const v = (h.fine ? KEY_SPEED_FINE : KEY_SPEED) * dt / (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
  p.x = Math.min(w, Math.max(0, p.x + dx * v));
  p.y = Math.min(hgt, Math.max(0, p.y + dy * v));
  return true;
}
