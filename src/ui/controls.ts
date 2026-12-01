/** Boutons, lumières, clavier et liaison du jardin avec le son et le rendu. */
import { MOODS, MOOD_KEYS, TINES, isMoodKey, type MoodKey } from '../core/config';
import { markAll } from '../core/garden';
import { undo, redo, canUndo, canRedo } from '../core/history';
import { newGarden } from '../core/compose';
import { save, persist } from '../storage/settings';
import { ensureAudio, tune, setVolume, pluck, bell, tok, note, panOf, undoSound, redoSound } from '../audio';
import { clearStoneCache, resetParts } from '../render';
import { garden as g, ui, $, type Tool } from './state';
import { scheduleAutosave } from './autosave';
import { keyCursor } from './gestures';
import { shortcutFor } from './keys';
import { enableKeyboard } from './keyboard';
import { MOOD_GLYPHS } from './glyphs';
import { showCoach } from './coach';

const root = (): number => MOODS[save.mood].root;

// à la souris on clique, au doigt on touche
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const HINTS: Record<Tool | 'auto', string> = {
  rake: 'Glissez pour ratisser le sable',
  stone: FINE ? 'Cliquez pour poser une pierre, cliquez dessus pour la retirer' : 'Touchez pour poser une pierre, touchez-la pour la retirer',
  smooth: 'Glissez pour effacer les traces',
  auto: 'Le jardinier ratisse pour vous. Respirez.',
};
/** Le jardin a le focus clavier : on dit quelles touches jouer. */
const KEY_HINTS: Record<Tool, string> = {
  rake: 'Flèches pour déplacer le râteau, Espace maintenue pour ratisser',
  stone: 'Flèches pour viser, Espace pour poser ou retirer une pierre',
  smooth: 'Flèches pour déplacer, Espace maintenue pour lisser',
};
export const setHint = (): void => { $('hint').textContent = ui.autoOn ? HINTS.auto : (keyCursor.on ? KEY_HINTS : HINTS)[ui.tool]; };

/** Met à jour l'état des boutons Annuler / Rétablir. */
export function refreshHistory(): void {
  const u = $<HTMLButtonElement>('undo'), r = $<HTMLButtonElement>('redo'), had = document.activeElement;
  u.disabled = !canUndo(g);
  r.disabled = !canRedo(g);
  // un bouton désactivé perd le focus : au clavier, on le passe au voisin plutôt que de le laisser filer
  if (had === u && u.disabled) (r.disabled ? $('new') : r).focus();
  else if (had === r && r.disabled) (u.disabled ? $('new') : u).focus();
}

export function setTool(t: Tool): void {
  ui.tool = t;
  document.querySelectorAll<HTMLElement>('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t)));
  setHint();
}

export function setMood(k: MoodKey): void {
  save.mood = k;
  document.querySelectorAll<HTMLElement>('[data-mood]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mood === k)));
  document.body.style.background = MOODS[k].bg;
  clearStoneCache(); markAll(g); resetParts(g); tune(); persist();
}

export function setAuto(on: boolean): void { ui.autoOn = on; $('auto').setAttribute('aria-pressed', String(on)); g.ag.pause = 20; setHint(); }

export function setSound(on: boolean): void {
  save.sound = on; $('snd').setAttribute('aria-pressed', String(on));
  $('sndw').setAttribute('d', on ? 'M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11' : 'M16 9.5l5 5M21 9.5l-5 5');
  setVolume(on); persist();
}

const doUndo = (): void => { ensureAudio(); if (undo(g)) scheduleAutosave(); refreshHistory(); };
const doRedo = (): void => { ensureAudio(); if (redo(g)) scheduleAutosave(); refreshHistory(); };
const doNew = (): void => { ensureAudio(); newGarden(g); ui.galleryId = null; ui.importedName = null; refreshHistory(); scheduleAutosave(); };

/** Le jardin parle au son et au rendu. */
function bindEvents(): void {
  g.events = {
    stonePlaced: (s, silent) => { if (!silent) bell(root() / 2 * (s.r > 34 ? .75 : 1), s.x); },
    stoneRemoved: s => pluck(root() / 2, .12, panOf(s.x)),
    restored: k => { if (k === 'undo') undoSound(); else if (k === 'redo') redoSound(); else pluck(root(), .08, 0); },
    newGarden: () => tok(.6),
    note: (x, y) => note(x, y, .11),
  };
}

export function bindControls(openGallery: () => void): void {
  bindEvents();
  document.querySelectorAll<HTMLElement>('[data-tool]').forEach(b => { b.onclick = () => { ensureAudio(); setTool(b.dataset.tool as Tool); }; });
  $('tines').onclick = () => {
    ui.tni = (ui.tni + 1) % TINES.length; const [n, name, d] = TINES[ui.tni];
    g.tines = n; $('tinesL').textContent = name; $('tines').setAttribute('aria-label', `Largeur du râteau : ${name}`); $('tic').setAttribute('d', d); setTool('rake');
  };
  // chaque lumière porte un signe en plus de sa couleur (soleil levant, soleil, soleil couchant, lune)
  $('moods').innerHTML = MOOD_KEYS.map(k => `<button class="sw" data-mood="${k}" title="${MOODS[k].name}" aria-label="${MOODS[k].name}" aria-pressed="false"><i style="background:${MOODS[k].sw}"><svg viewBox="0 0 24 24" class="${MOOD_GLYPHS[k].ink}"><path d="${MOOD_GLYPHS[k].d}"/></svg></i></button>`).join('');
  document.querySelectorAll<HTMLElement>('[data-mood]').forEach(b => { b.onclick = () => { ensureAudio(); if (isMoodKey(b.dataset.mood)) setMood(b.dataset.mood); pluck(root(), .12, 0); }; });
  $('undo').onclick = doUndo;
  $('redo').onclick = doRedo;
  $('new').onclick = doNew;
  $('auto').onclick = () => { ensureAudio(); setAuto(!ui.autoOn); };
  $('snd').onclick = () => { ensureAudio(); setSound(!save.sound); };
  $('gal').onclick = () => { ensureAudio(); openGallery(); };
  addEventListener('keydown', e => {
    if (!ui.entered || ui.panel) return;
    const sc = shortcutFor(e);
    if (sc === null) return;
    if (sc === 'undo' || sc === 'redo') e.preventDefault();
    if (sc === 'undo') doUndo(); else if (sc === 'redo') doRedo();
    else if (sc === 'auto') setAuto(!ui.autoOn); else if (sc === 'new') doNew(); else if (sc === 'gallery') openGallery();
    else setTool(sc);
  });
  $('go').onclick = e => {
    // un clic venu du clavier (Entrée, Espace) n'a pas de position : detail vaut 0
    const go = $('go'), byKey = e.detail === 0;
    ui.entered = true; ensureAudio(); $('intro').classList.add('gone'); document.body.classList.remove('pre'); setAuto(false);
    // l'accueil s'efface : plus rien à atteindre au clavier dedans, la barre d'outils devient atteignable
    $('intro').inert = true; $('bar').inert = false; enableKeyboard();
    // entré au clavier : le focus va au jardin (flèches et Espace), sinon il ne reste pas sur un bouton caché
    if (byKey) $('g').focus(); else go.blur();
    setTimeout(() => { $('intro').style.display = 'none'; }, 1700);
    if (save.sound) setTimeout(() => bell(root() / 2, g.vw / 2), 200);
    showCoach();
  };
}
