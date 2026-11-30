/** Gestes au doigt et à la souris : un seul pointeur à la fois, lissé image par image. */
import { C } from '../core/config';
import { pushUndo } from '../core/history';
import { rakeSeg, smoothAt, placeStone, stoneAt, removeStone, randomRadius } from '../core/tools';
import { ensureAudio, note, swish } from '../audio';
import { cv, pushParts, type Cursor } from '../render';
import { garden as g, ui } from './state';

let down: number | null = null;
const ptr = { x: -99, y: -99, in: false, mouse: false };
const pen = { x: 0, y: 0, on: false };
const dir = { x: 1, y: 0 };
let travel = 0;
/** Le geste n'a encore rien tracé : son pas d'annulation n'est créé qu'au premier trait,
 * pour qu'un simple toucher du sable n'ajoute pas un « Annuler » vide ni n'efface « Rétablir ». */
let pending = false;

export const isDrawing = (): boolean => down !== null;

/** Applique l'outil sur un bout de geste (pixels d'écran). */
function applyTool(ax: number, ay: number, bx: number, by: number, speed: number): void {
  if (ui.tool === 'rake') { rakeSeg(g, ax / C, ay / C, bx / C, by / C); swish(speed); }
  else { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6)); for (let i = 1; i <= n; i++) smoothAt(g, (ax + (bx - ax) * i / n) / C, (ay + (by - ay) * i / n) / C, 13); swish(speed * .6, true); }
}

/** Interrompt le geste en cours (onglet caché, galerie ouverte). */
export function cancelGesture(): void { if (down === null) return; down = null; pen.on = false; pending = false; swish(0); document.body.classList.remove('quiet'); }

/** Pointeur virtuel du clavier (les vrais pointeurs ont un identifiant positif ou nul). */
export const KEY_POINTER = -1;
/** Le curseur du clavier est montré (le jardin a le focus clavier). */
export const keyCursor = { on: false };
let changed: () => void = () => {};

/** Commence un geste en (x, y) : pose ou retire une pierre, ou pose le râteau sur le sable.
 * `id` : pointeur, ou KEY_POINTER. Renvoie true si un tracé commence (à finir par releaseGesture). */
export function pressAt(x: number, y: number, id: number): boolean {
  if (down !== null || !ui.entered || ui.panel) return false;
  ensureAudio(); ui.lastAct = performance.now();
  ptr.x = x; ptr.y = y;
  if (ui.tool === 'stone') { pushUndo(g); const i = stoneAt(g, x, y); if (i >= 0) removeStone(g, i); else placeStone(g, x, y, randomRadius(g)); changed(); return false; }
  down = id; pending = true; pen.x = x; pen.y = y; pen.on = true; travel = 0; document.body.classList.add('quiet');
  return true;
}

/** Le pointeur (ou le curseur du clavier) est en (x, y). */
export function pointTo(x: number, y: number): void { ptr.x = x; ptr.y = y; ui.lastAct = performance.now(); }

/** Position actuelle du pointeur (lecture seule). */
export const pointer = (): { readonly x: number; readonly y: number } => ptr;

/** Fin du tracé commencé par ce pointeur. */
export function releaseGesture(id: number): void { if (id !== down) return; const drew = !pending; cancelGesture(); if (drew) changed(); }

export function bindGestures(onChange: () => void): void {
  changed = onChange;
  cv.addEventListener('pointerdown', e => {
    if (down !== null) return;
    keyCursor.on = false; ptr.mouse = e.pointerType === 'mouse';
    if (!pressAt(e.clientX, e.clientY, e.pointerId)) return;
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
  });
  cv.addEventListener('pointermove', e => { if (down !== null && e.pointerId !== down) return; pointTo(e.clientX, e.clientY); ptr.in = true; ptr.mouse = e.pointerType === 'mouse'; });
  const up = (e: PointerEvent): void => releaseGesture(e.pointerId);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.in = false; });
}

/** Fait avancer le geste d'une image : le « stylo » rattrape le doigt en douceur. */
export function stepGesture(dt: number): void {
  if (down === null || !pen.on) return;
  const k = .38 * Math.min(dt, 2), nx = pen.x + (ptr.x - pen.x) * k, ny = pen.y + (ptr.y - pen.y) * k, dx = nx - pen.x, dy = ny - pen.y, d = Math.hypot(dx, dy);
  if (d <= .25) { swish(0); return; }
  if (pending) { pending = false; pushUndo(g); changed(); }
  applyTool(pen.x, pen.y, nx, ny, d / dt); dir.x += (dx / d - dir.x) * .3; dir.y += (dy / d - dir.y) * .3; const L = Math.hypot(dir.x, dir.y) || 1; dir.x /= L; dir.y /= L;
  pushParts(nx, ny, dx, dy); travel += d; if (ui.tool === 'rake' && travel > 44) { travel = 0; note(nx, ny); } pen.x = nx; pen.y = ny;
}

/** Remplit `c` avec le curseur du joueur ; false s'il n'y en a pas à montrer. */
export function playerCursor(c: Cursor): boolean {
  if (!ui.entered || ui.panel || !(down !== null || keyCursor.on || (ptr.in && ptr.mouse))) return false;
  const p = down !== null && pen.on ? pen : ptr;
  c.x = p.x; c.y = p.y; c.dx = dir.x; c.dy = dir.y; c.tool = ui.tool;
  return true;
}
