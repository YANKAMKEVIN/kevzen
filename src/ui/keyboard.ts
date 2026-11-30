/** Le jardin au clavier : quand il a le focus (Tab), les flèches déplacent un curseur (Maj : finement),
 * Espace ou Entrée pose ou retire une pierre, ou, maintenue, ratisse et lisse le sable en suivant les flèches.
 * Les mêmes gestes qu'au doigt, passés par gestures.ts : annuler, sons et sauvegarde suivent. */
import { cv } from '../render';
import { garden as g, ui } from './state';
import { pressAt, pointTo, releaseGesture, pointer, keyCursor, KEY_POINTER } from './gestures';
import { setArrow, stepCursor, type Held } from './keys';

const held: Held = { left: false, right: false, up: false, down: false, fine: false };
/** Position du curseur du clavier, réutilisée à chaque image. */
const at = { x: 0, y: 0 };
let placed = false;
let onHint: () => void = () => {};

const isAction = (k: string): boolean => k === ' ' || k === 'Enter';

function release(): void {
  held.left = held.right = held.up = held.down = held.fine = false;
  releaseGesture(KEY_POINTER);
}

/** Montre le curseur du clavier, au centre la première fois, sinon là où était le pointeur. */
function activate(): void {
  if (keyCursor.on) return;
  const p = pointer();
  if (!placed || p.x < 0) { at.x = g.vw / 2; at.y = g.vh / 2; placed = true; } else { at.x = p.x; at.y = p.y; }
  pointTo(at.x, at.y);
  keyCursor.on = true; onHint();
}

/** Le jardin entre dans l'ordre de tabulation (à l'entrée dans le jardin). */
export function enableKeyboard(): void { cv.tabIndex = 0; }

/** Le curseur du clavier avance d'une image (appelé par la boucle, sans allocation). */
export function stepKeys(dt: number): void {
  if (!keyCursor.on || ui.panel) return;
  if (stepCursor(at, held, dt, g.vw, g.vh)) pointTo(at.x, at.y);
}

export function bindKeyboard(hint: () => void): void {
  onHint = hint;
  // atteignable au clavier seulement une fois entré (enableKeyboard) : avant, c'est l'accueil qui compte
  cv.tabIndex = -1;
  // focus par Tab (pas au doigt ni à la souris : le curseur ne doit pas rester sous le doigt)
  cv.addEventListener('focus', () => { if (ui.entered && cv.matches(':focus-visible')) activate(); });
  cv.addEventListener('blur', () => { release(); keyCursor.on = false; onHint(); });
  cv.addEventListener('pointerdown', () => { if (keyCursor.on) { release(); keyCursor.on = false; onHint(); } });
  cv.addEventListener('keydown', e => {
    if (!ui.entered || ui.panel) return;
    if (e.key === 'Shift') { held.fine = true; return; }
    if (setArrow(held, e.key, true)) { e.preventDefault(); activate(); held.fine = e.shiftKey; return; }
    if (isAction(e.key)) {
      e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      activate(); pressAt(at.x, at.y, KEY_POINTER);
    } else if (e.key === 'Escape') release();
  });
  // Alt+Tab avec une flèche enfoncée : le relâchement n'arrivera jamais, le curseur ne doit pas filer
  addEventListener('blur', release);
  cv.addEventListener('keyup', e => {
    if (e.key === 'Shift') held.fine = false;
    else if (setArrow(held, e.key, false)) e.preventDefault();
    else if (isAction(e.key)) releaseGesture(KEY_POINTER);
  });
}
