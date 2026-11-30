// Le jardin entier au clavier : accueil, ratisser et poser des pierres (flèches + Espace / Entrée),
// raccourcis qui ne se répètent pas et ne volent pas ceux du navigateur, focus jamais perdu,
// galerie au clavier.
import type { Page } from '@playwright/test';
import { test, expect, sleep, snap, changed, stones, URL_SEED } from './helpers';

const active = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName || '');
const undos = (page: Page): Promise<number> => page.evaluate(() => __kz.G.undoS.length);
/** Une touche gardée enfoncée : le navigateur répète keydown avec repeat = true (Playwright ne le fait pas). */
const repeatKey = (page: Page, key: string, n: number, init: { metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean } = {}): Promise<void> => page.evaluate(({ key, n, init }) => {
  const t = document.activeElement ?? document.body;
  for (let i = 0; i < n; i++) t.dispatchEvent(new KeyboardEvent('keydown', { key, repeat: i > 0, bubbles: true, cancelable: true, ...init }));
  t.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
}, { key, n, init });

/** Plusieurs flèches (avec Maj) enfoncées ou relâchées d'un coup, sur l'élément qui a le focus. */
const arrows = (page: Page, type: 'keydown' | 'keyup', keys: string[]): Promise<void> => page.evaluate(({ type, keys }) => {
  const t = document.activeElement ?? document.body;
  for (const key of keys) t.dispatchEvent(new KeyboardEvent(type, { key, shiftKey: true, bubbles: true, cancelable: true }));
}, { type, keys });

/** Entre au clavier : le bouton de l'accueil a le focus, Entrée suffit. */
async function enterByKeyboard(page: Page): Promise<void> {
  await page.goto(URL_SEED);
  await expect.poll(() => active(page)).toBe('go');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => __kz.ui.entered)).toBe(true);
}

test('accueil au clavier : le bouton a le focus, la barre cachée est hors d\'atteinte, Entrée mène au jardin', async ({ page }) => {
  await page.goto(URL_SEED);
  await expect.poll(() => active(page)).toBe('go');
  // bug : Tab partait sur les 14 boutons invisibles de la barre d'outils avant d'atteindre « Entrer »
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    const a = await active(page);
    expect(['go', 'BODY'], `Tab n°${i + 1} ne va pas sur un bouton caché (${a})`).toContain(a);
  }
  await page.keyboard.press('Shift+Tab');
  if (await active(page) !== 'go') await page.focus('#go');
  await page.keyboard.press('Enter');
  await expect.poll(() => active(page), 'le focus passe au jardin').toBe('g');
  await expect(page.locator('#hint')).toHaveText(/Flèches.*Espace/);
  await expect(page.locator('#intro')).toBeHidden({ timeout: 4000 });
  // la barre est atteignable une fois entré
  await page.keyboard.press('Tab');
  expect(await active(page)).toBe('t-rake');
  await expect(page.locator('#hint')).toHaveText('Glissez pour ratisser le sable');
});

test('entrer à la souris ne laisse pas le focus sur le bouton caché de l\'accueil', async ({ page }) => {
  await page.goto(URL_SEED);
  await page.click('#go');
  await expect.poll(() => active(page)).toBe('BODY');
  await expect(page.locator('#hint')).toHaveText('Glissez pour ratisser le sable');
});

test('ratisser au clavier : Espace maintenue + flèches creusent le sable, un seul pas à annuler', async ({ page }) => {
  await enterByKeyboard(page);
  await snap(page);
  const u0 = await undos(page);
  await page.keyboard.down(' ');
  await page.keyboard.down('ArrowRight'); await sleep(600); await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowUp'); await sleep(500); await page.keyboard.up('ArrowUp');
  await sleep(300);
  await page.keyboard.up(' ');
  await sleep(150);
  expect(await changed(page), 'le sable est ratissé').toBeGreaterThan(100);
  expect(await undos(page), 'un geste = un pas d\'annulation').toBe(u0 + 1);
  // Espace relâchée : les flèches déplacent le curseur sans creuser
  await snap(page);
  await page.keyboard.down('ArrowLeft'); await sleep(400); await page.keyboard.up('ArrowLeft'); await sleep(200);
  expect(await changed(page), 'sans Espace, rien n\'est creusé').toBe(0);
  await page.keyboard.press('z'); await sleep(200);
  expect(await undos(page)).toBe(u0);
});

test('lisser au clavier', async ({ page }) => {
  await enterByKeyboard(page);
  await page.keyboard.press('3');
  await expect(page.locator('#hint')).toHaveText(/Espace maintenue pour lisser/);
  await snap(page);
  await page.keyboard.down('Enter');
  await page.keyboard.down('ArrowDown'); await sleep(500); await page.keyboard.up('ArrowDown');
  await sleep(200); await page.keyboard.up('Enter'); await sleep(100);
  expect(await changed(page), 'Entrée maintenue lisse aussi').toBeGreaterThan(10);
});

test('pierres au clavier : Entrée pose, Entrée sur la pierre la retire, Maj vise finement', async ({ page }) => {
  await enterByKeyboard(page);
  await page.keyboard.press('2');
  await expect(page.locator('#hint')).toHaveText(/Flèches pour viser, Espace pour poser ou retirer une pierre/);
  // aller vers un coin libre : le curseur ne sort jamais du jardin
  await page.keyboard.down('ArrowLeft'); await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => { const p = __kz.pointer(); return [p.x, p.y]; }), { timeout: 15_000 }).toEqual([0, 0]);
  await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
  const s0 = await stones(page);
  // Maj : pas fins, pour viser au pixel près
  // les deux flèches enfoncées et relâchées dans la même tâche : aucune image ne voit une seule flèche
  await arrows(page, 'keydown', ['ArrowRight', 'ArrowDown']);
  await expect.poll(() => page.evaluate(() => __kz.pointer().y), { timeout: 15_000 }).toBeGreaterThan(40);
  await arrows(page, 'keyup', ['ArrowRight', 'ArrowDown']);
  const p = await page.evaluate(() => __kz.pointer());
  expect(p.x, 'en diagonale fine, x et y avancent ensemble').toBeCloseTo(p.y, 5);
  await page.keyboard.press('Enter'); await sleep(300);
  expect(await stones(page), 'Entrée pose une pierre').toBe(s0 + 1);
  const st = await page.evaluate(() => __kz.G.stones[__kz.G.stones.length - 1]);
  expect(st.x, 'pierre près du coin, dans le jardin').toBeGreaterThanOrEqual(0);
  expect(st.x).toBeCloseTo(p.x, 0); expect(st.y).toBeCloseTo(p.y, 0);
  await page.keyboard.press(' '); await sleep(300);
  expect(await stones(page), 'Espace sur la pierre la retire').toBe(s0);
  // Entrée gardée enfoncée : une seule pierre, pas une pluie
  await repeatKey(page, 'Enter', 20);
  expect(await stones(page), 'Entrée répétée : une seule pierre').toBe(s0 + 1);
});

test('raccourcis : touche gardée et combinaisons du navigateur ne touchent pas au jardin', async ({ page }) => {
  await enterByKeyboard(page);
  await page.focus('body').catch(() => {});
  const u0 = await undos(page);
  // bug : garder N enfoncé composait un jardin par répétition (~30 par seconde)
  await repeatKey(page, 'n', 25);
  expect(await undos(page), 'N gardé : un seul nouveau jardin').toBe(u0 + 1);
  // bug : garder M faisait clignoter Méditer
  await repeatKey(page, 'm', 24);
  expect(await page.evaluate(() => __kz.ui.autoOn), 'M gardé : Méditer basculé une seule fois').toBe(true);
  await page.keyboard.press('m');
  expect(await page.evaluate(() => __kz.ui.autoOn)).toBe(false);
  // bug : Cmd+G (rechercher la suite), Ctrl+1 (premier onglet), Alt+N… agissaient aussi sur le jardin
  await repeatKey(page, 'g', 1, { metaKey: true });
  await repeatKey(page, 'g', 1, { ctrlKey: true });
  expect(await page.evaluate(() => __kz.ui.panel), 'Cmd+G / Ctrl+G n\'ouvrent pas la galerie').toBe(false);
  await repeatKey(page, '2', 1, { ctrlKey: true });
  expect(await page.evaluate(() => __kz.ui.tool), 'Ctrl+2 ne change pas d\'outil').toBe('rake');
  await repeatKey(page, 'n', 1, { altKey: true });
  expect(await undos(page), 'Alt+N ne compose rien').toBe(u0 + 1);
  // Annuler, lui, se répète quand on garde Z
  await page.keyboard.press('Control+z');
  expect(await undos(page), 'Ctrl+Z annule').toBe(u0);
});

test('focus : Annuler épuisé passe la main à Rétablir, et inversement', async ({ page }) => {
  await enterByKeyboard(page);
  await page.keyboard.press('n'); await page.keyboard.press('n'); await sleep(200);
  await page.focus('#undo');
  for (let i = 0; i < 40 && !(await page.locator('#undo').isDisabled()); i++) await page.keyboard.press('Enter');
  expect(await page.locator('#undo').isDisabled()).toBe(true);
  expect(await active(page), 'le focus n\'est pas perdu quand Annuler se désactive').toBe('redo');
  for (let i = 0; i < 40 && !(await page.locator('#redo').isDisabled()); i++) await page.keyboard.press('Enter');
  expect(await page.locator('#redo').isDisabled()).toBe(true);
  expect(await active(page), 'puis revient sur Annuler').toBe('undo');
});

test('largeur du râteau : le lecteur d\'écran entend la largeur choisie', async ({ page }) => {
  await enterByKeyboard(page);
  await expect(page.locator('#tines')).toHaveAttribute('aria-label', 'Largeur du râteau : Moyen');
  await page.focus('#tines'); await page.keyboard.press('Enter');
  await expect(page.locator('#tines')).toHaveAttribute('aria-label', 'Largeur du râteau : Large');
  await page.keyboard.press(' ');
  await expect(page.locator('#tines')).toHaveAttribute('aria-label', 'Largeur du râteau : Fin');
});

test('galerie au clavier : G ouvre, focus dedans, effacer annoncé, Échap rend le focus au jardin', async ({ page }) => {
  await enterByKeyboard(page);
  await page.keyboard.press('g');
  await expect(page.locator('#galerie')).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement?.closest('#galerie')), 'focus dans la galerie').toBe(true);
  await page.focus('#galSave'); await page.keyboard.press('Enter');
  await expect(page.locator('#galList li')).toHaveCount(1);
  const del = page.locator('#galList .del');
  await del.focus(); await page.keyboard.press('Enter');
  await expect(del).toHaveText('Sûr ?');
  await expect(del).toHaveAttribute('aria-label', /^Confirmer : effacer /);
  await page.keyboard.press('Escape');
  await expect(page.locator('#galerie')).toBeHidden();
  await expect.poll(() => active(page), 'le focus revient au jardin').toBe('g');
  // de retour au jardin, le clavier joue toujours
  await page.keyboard.press('2');
  const s0 = await stones(page);
  await page.keyboard.press('Enter'); await sleep(200);
  expect(Math.abs(await stones(page) - s0)).toBe(1);
});

test('fenêtre quittée (Alt+Tab) flèche enfoncée : le curseur ne file pas tout seul', async ({ page }) => {
  await enterByKeyboard(page);
  await page.keyboard.down('ArrowRight'); await sleep(200);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await snap(page);
  await page.keyboard.down(' '); await sleep(500); await page.keyboard.up(' ');
  await page.keyboard.up('ArrowRight');
  expect(await changed(page), 'après la perte de la fenêtre, le râteau reste sur place').toBe(0);
});
