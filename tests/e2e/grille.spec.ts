// Grille tirée du top 10 mobile, mesurée sur un téléphone debout : bouton d'entrée sous le pouce,
// un seul écran avant de jouer, main fantôme jusqu'au premier trait (fait en moins de 10 s),
// lumières reconnaissables sans la couleur, commandes d'au moins 44 px, textes lisibles.
import { devices, type BrowserContextOptions } from '@playwright/test';
import { test, expect, check, sleep, snap, changed, swipe, touchEl, watchErrors, URL_FREE } from './helpers';

const strip = ({ defaultBrowserType: _, ...d }: (typeof devices)[string]): BrowserContextOptions => d;

const lum = (c: number[]): number => {
  const f = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const contrast = (a: number[], b: number[]): number => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const rgb = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);

test('grille : entrée sous le pouce, premier trait guidé en moins de 10 s, lumières signées', async ({ browser }) => {
  const ctx = await browser.newContext({ ...strip(devices['Pixel 7']), reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  await page.goto(URL_FREE);
  const h = page.viewportSize()!.height;

  // Accueil : un seul bouton, au moins 240 × 52, entre 72 et 79 % de la hauteur.
  const go = (await page.locator('#go').boundingBox())!;
  const centre = (go.y + go.height / 2) / h;
  check(go.width >= 240 && go.height >= 52, `bouton d'entrée : ${Math.round(go.width)} × ${Math.round(go.height)} px (au moins 240 × 52)`);
  check(centre >= 0.72 && centre <= 0.79, `bouton d'entrée à ${(centre * 100).toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
  check(await page.locator('#intro button').count() === 1, 'un seul bouton à l\'accueil');
  const goStyle = await page.locator('#go').evaluate(e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor]; });
  check(contrast(rgb(goStyle[0]), rgb(goStyle[1])) >= 4.5, 'texte du bouton d\'entrée lisible (4,5:1 au moins)');
  // Les petites lignes de l'accueil ne sont plus estompées.
  for (const sel of ['.intro small.note', '#ver']) {
    check(Number(await page.locator(sel).evaluate(e => getComputedStyle(e).opacity)) >= 0.85, `« ${sel} » n'est pas estompé`);
  }

  // Un seul écran avant de jouer : le toucher suivant est déjà dans le sable.
  await touchEl(page, cdp, '#go');
  await expect(page.locator('#intro')).toBeHidden({ timeout: 4000 });

  // La main glisse sur le sable, sans voler les touchers.
  const coach = page.locator('#coach');
  await expect(coach).toBeVisible();
  check(await page.evaluate(() => __kz.coach() === true), 'la main fantôme est montrée au premier lancement');
  check(await coach.evaluate(e => getComputedStyle(e).pointerEvents) === 'none', 'la main ne prend aucun toucher');
  const cb = (await coach.boundingBox())!;
  check(cb.y > h * 0.2 && cb.y + cb.height < h * 0.7, 'la main est au milieu du sable, loin de la barre');

  // Premier trait là où la main le montre : le sable change, la main s'efface, en moins de 10 s.
  await snap(page);
  const y = Math.round(h * 0.44), w = page.viewportSize()!.width;
  await swipe(cdp, [[w / 2 - 90, y + 14], [w / 2, y - 10], [w / 2 + 90, y + 14]]);
  check(await changed(page) > 100, 'le premier trait ratisse le sable');
  check(Date.now() - t0 < 10_000, `premier trait en ${((Date.now() - t0) / 1000).toFixed(1)} s (moins de 10 s)`);
  await expect(coach).toBeHidden();
  check(await page.evaluate(() => localStorage.getItem('kevzen.guide')) === '1', 'premier geste retenu sur l\'appareil');

  // Barre : chaque commande fait 44 px, chaque lumière porte un signe distinct.
  const small = await page.locator('#bar button').evaluateAll(els => els.map(e => e.getBoundingClientRect()).filter(r => r.width < 44 || r.height < 44).length);
  check(small === 0, 'barre d\'outils : toutes les commandes font au moins 44 px');
  const glyphs = await page.locator('#moods .sw svg path').evaluateAll(els => els.map(e => e.getAttribute('d')));
  check(glyphs.length === 4 && new Set(glyphs).size === 4, 'les quatre lumières portent chacune un signe différent');
  check((await page.locator('.top').evaluate(e => getComputedStyle(e).backgroundColor)).replace(/\s/g, '') === 'rgba(24,20,18,0.62)', 'verre de la bulle du haut assez sombre');
  const hint = await page.locator('#hint').evaluate(e => getComputedStyle(e).color);
  // fond de la bulle du haut : verre sombre (24,20,18 à 62 %) sur le sable le plus clair (255,245,240)
  const glass = [24, 20, 18].map((v, k) => v * 0.62 + [255, 245, 240][k] * 0.38);
  check(contrast(rgb(hint), glass) >= 4.5, `consigne lisible même sur le sable le plus clair (${contrast(rgb(hint), glass).toFixed(1)}:1)`);

  // Au retour, plus de main : le joueur sait ratisser.
  await page.reload();
  await touchEl(page, cdp, '#go');
  await expect(page.locator('#intro')).toBeHidden({ timeout: 4000 });
  await sleep(200);
  await expect(coach).toBeHidden();
  expect(errors, 'aucune erreur dans la page').toEqual([]);
  await ctx.close();
});
