/**
 * Parcours complet de l'appli Android de KevZen sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, entrée dans
 * le jardin, râteau et pierre au doigt, galerie (enregistrer), méditation, bouton retour (galerie,
 * méditation, sortie), arrière-plan (jardin gardé, image et son arrêtés), paysage, cadence d'images.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const jardin = (page) => page.evaluate(() => window.__kz.serialize());

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (await page.evaluate((s) => !!document.querySelector(s), sel)) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Un trait de râteau au doigt, de (x0, y0) à (x1, y1) en fractions de l'écran, doigt tenu entre les pas. */
async function ratisser(page, x0, y0, x1, y1) {
  const v = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(await screenPoint(page, v.w * (x0 + ((x1 - x0) * i) / 8), v.h * (y0 + ((y1 - y0) * i) / 8)));
  await sh(`input motionevent DOWN ${pts[0].x} ${pts[0].y}`);
  for (const p of pts.slice(1)) {
    await sh(`input motionevent MOVE ${p.x} ${p.y}`);
    await sleep(120);
  }
  await sh(`input motionevent UP ${pts[8].x} ${pts[8].y}`);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kz && !!document.querySelector('#go') && !window.__kz.ui.entered, 120000);
  check(true, `appli ouverte et accueil affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['500 20px "Shippori Mincho"', '400 20px "Zen Kaku Gothic New"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Shippori Mincho', 'Zen Kaku Gothic New'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVZEN natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-accueil');

  // Entrée dans le jardin au doigt.
  await toucherVers(page, '#go', 'entrée dans le jardin au doigt', () => window.__kz.ui.entered);
  await sleep(2000);

  // Râteau : un trait au doigt creuse le sable (le jardin enregistrable change).
  const avant = await jardin(page);
  let ratisse = false;
  for (let essai = 1; essai <= 3 && !ratisse; essai++) {
    await ratisser(page, 0.2, 0.45 + essai * 0.04, 0.8, 0.5 + essai * 0.04);
    ratisse = await until(page, 'trait de râteau', (s) => window.__kz.serialize() !== s, 6000, avant);
  }
  if (!check(ratisse, 'râteau au doigt : le sable est creusé')) await diag('râteau');

  // Pierre : l'outil, puis un toucher sur le sable.
  await toucherVers(page, '#t-stone', 'outil Pierre au doigt', () => window.__kz.ui.tool === 'stone');
  const n0 = await page.evaluate(() => window.__kz.G.stones.length);
  let posee = false;
  for (let essai = 1; essai <= 3 && !posee; essai++) {
    const v = await page.evaluate((k) => ({ x: innerWidth * (0.3 + k * 0.15), y: innerHeight * 0.35 }), essai);
    const e = await screenPoint(page, v.x, v.y);
    await sh(`input tap ${e.x} ${e.y}`);
    posee = await until(page, 'pierre posée', (n) => window.__kz.G.stones.length > n, 6000, n0);
  }
  if (!check(posee, `pierre posée au doigt (${n0} → ${await page.evaluate(() => window.__kz.G.stones.length)})`)) await diag('pierre');
  await sleep(1500);
  await shot('2-jardin');

  const fps = await measureFps(page);
  const dpr = await page.evaluate(() => window.__kz.view.dpr);
  check(fps >= MIN_FPS, `cadence dans le jardin : ${fps.toFixed(0)} images/s, résolution ×${dpr} (minimum ${MIN_FPS} sur l'émulateur)`);

  // Galerie : on enregistre le jardin ; le retour referme la galerie.
  await toucherVers(page, '#gal', 'galerie au doigt', () => window.__kz.ui.panel);
  await toucherVers(page, '#galSave', 'jardin enregistré dans la galerie', () => document.querySelectorAll('#galList li').length > 0);
  await shot('3-galerie');
  await retourVers(page, 'retour sur la galerie : elle se referme', () => !window.__kz.ui.panel && !document.querySelector('#galerie').open);

  // Méditer : le jardinier invisible ratisse ; le retour l'arrête (l'appli reste ouverte).
  await toucherVers(page, '#auto', 'méditation au doigt', () => window.__kz.ui.autoOn);
  await sleep(2500);
  await retourVers(page, 'retour en méditation : elle s’arrête', () => !window.__kz.ui.autoOn);

  // Arrière-plan (bouton accueil) : le jardin est gardé, l'image s'arrête puis repart au retour.
  await page.evaluate(() => localStorage.removeItem('kevzen.encours'));
  await ratisser(page, 0.25, 0.3, 0.7, 0.32);
  const pauses = await page.evaluate(() => window.__kz.loop.pauses);
  await homeAndBack();
  await sleep(1500);
  const garde = await page.evaluate(() => (localStorage.getItem('kevzen.encours') || '').length > 20);
  const etat = await page.evaluate((p) => ({ arretee: window.__kz.loop.pauses > p, repart: window.__kz.loop.running }), pauses);
  if (!check(garde && etat.arretee && etat.repart, `après un passage en arrière-plan : jardin gardé (${garde}), image arrêtée puis relancée (${JSON.stringify(etat)})`)) await diag('après accueil');

  // Téléphone tourné à l'horizontale : le jardin suit, la barre d'outils reste entière.
  await rotate(page, 1);
  await sleep(1500);
  const tenue = await page.evaluate(() => {
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    return { w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, barre: inside(document.getElementById('bar')) };
  });
  check(tenue.paysage && !tenue.overflow && tenue.barre, `paysage : jardin plein écran, barre d'outils entière (${JSON.stringify(tenue)})`);
  await shot('4-paysage');
  await rotate(page, 0);
  await sleep(1500);

  // Retour dans le jardin : l'appli se ferme (le jardin reste gardé pour la prochaine fois).
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour dans le jardin : l'appli se ferme")) await diag('retour dans le jardin');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
