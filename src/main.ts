/** Point d'entrée : relie le jardin (modèle pur), le rendu, le son, l'interface et la sauvegarde. */
import './fonts';
import '../style.css';
import { VERSION, clamp } from './core/config';
import { seed } from './core/garden';
import { compose } from './core/compose';
import { fillFlat } from './core/garden';
import { serializeGarden } from './core/serialize';
import { save } from './storage/settings';
import { loadArt } from './art';
import { bindAudio, heard } from './audio';
import { resize, clampParts, clearStoneCache, stats, view, quality } from './render';
import { garden as g, ui, $ } from './ui/state';
import { bindGestures, pointer } from './ui/gestures';
import { bindControls, setMood, setSound, setTool, refreshHistory, setHint, setAuto } from './ui/controls';
import { bindKeyboard } from './ui/keyboard';
import { bindGallery, openGallery, closeGallery } from './ui/gallery';
import { start, bindVisibility, loop, veille } from './ui/loop';
import { bindAutosave, resumeAutosave, scheduleAutosave, autosave, flushAutosave } from './ui/autosave';
import { initNatif, isNative } from './native/natif';
import { coachDone, coachShown } from './ui/coach';

const params = new URLSearchParams(location.search);
const graine = Number(params.get('graine'));
const seeded = Number.isInteger(graine) && graine > 0;
if (seeded) seed(g, graine);
g.ag.s = g.rand() * 99;
$('ver').textContent = 'v' + VERSION;

bindAudio(g);
bindControls(openGallery);
bindGallery();
bindGestures(() => { refreshHistory(); scheduleAutosave(); coachDone(); });
bindKeyboard(setHint);
bindVisibility();
bindAutosave();
addEventListener('resize', () => { resize(g); clampParts(g); refreshHistory(); });

resize(g); compose(g); fillFlat(g);
// le jardin laissé la dernière fois revient (sauf avec ?graine=N, qui rejoue un jardin précis)
if (!seeded && resumeAutosave()) { ui.resumed = true; $('resume').hidden = false; }
setMood(save.mood); setSound(save.sound); setTool('rake'); refreshHistory();
start();

// Appli Android : résolution adaptée au téléphone si les images arrivent trop lentement.
quality.auto = isNative();
// Appli Android : bouton retour (galerie, méditation, sortie) et arrière-plan (jardin gardé, son coupé).
initNatif({
  etatRetour: () => ({ galerie: ui.panel, medite: ui.entered && ui.autoOn }),
  retour: a => { if (a === 'fermer') closeGallery(); else setAuto(false); },
  veille: cachee => { if (cachee) flushAutosave(); veille(cachee); },
});

/** Accès pour les tests de bout en bout (lecture seule en pratique). */
const kz: Record<string, unknown> = { G: g, ui, save, clamp, stats, view, quality, loop, serialize: () => serializeGarden(g), autosave, heard, pointer, coach: coachShown };
Object.assign(window, { __kz: kz });

// visuels peints (titre, sable, pierres) : le jeu démarre sans eux et les prend dès qu'ils arrivent
void loadArt().then(n => { clearStoneCache(); kz.art = n; });
