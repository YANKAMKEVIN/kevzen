/** Main fantôme du premier geste : elle glisse sur le sable, puis s'efface au premier trait du joueur. */
import { browserStore } from '../storage/store';
import { markCoached, needsCoach } from '../storage/coach';
import { $, ui } from './state';

let shown = false;

/** À l'entrée dans le jardin : montre la main si le joueur n'a encore jamais ratissé. */
export function showCoach(): void {
  if (!needsCoach(browserStore(), ui.resumed)) return;
  shown = true;
  $('coach').hidden = false;
}

/** Au premier changement fait par le joueur (trait, pierre) : la main s'efface pour de bon. */
export function coachDone(): void {
  if (!shown) return;
  shown = false;
  $('coach').hidden = true;
  markCoached(browserStore());
}

export const coachShown = (): boolean => shown;
