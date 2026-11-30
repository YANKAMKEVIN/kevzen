// Au doigt et pour tous : cibles d'au moins 44 px sur petit téléphone et téléphone couché,
// polices embarquées (aucune requête vers un service tiers), mouvements réduits respectés.
import { devices, type BrowserContextOptions, type Page } from '@playwright/test';
import { test, expect, sleep, watchErrors, URL_SEED } from './helpers';

const strip = ({ defaultBrowserType: _, ...d }: (typeof devices)[string]): BrowserContextOptions => d;
const PHONES: [string, BrowserContextOptions][] = [
  ['iPhone SE', strip(devices['iPhone SE'])],
  ['Pixel 7 couché', { ...strip(devices['Pixel 7']), viewport: { width: 915, height: 412 } }],
  ['petit Android 360 px', { ...strip(devices['Pixel 7']), viewport: { width: 360, height: 740 } }],
];

/** Boutons et champs visibles de moins de 44 × 44 px. */
const tooSmall = (page: Page, scope: string): Promise<string[]> => page.evaluate(scope => [...document.querySelectorAll<HTMLElement>(`${scope} button, ${scope} input:not([type=file])`)]
  .filter(e => e.offsetParent !== null && !e.closest('[inert]'))
  .map(e => { const r = e.getBoundingClientRect(); return { n: e.id || e.className || e.tagName, w: Math.round(r.width), h: Math.round(r.height) }; })
  .filter(b => b.w < 44 || b.h < 44).map(b => `${b.n} ${b.w}×${b.h}`), scope);

for (const [name, ctxOpts] of PHONES) {
  test(`cibles de 44 px au moins : ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(URL_SEED);
    expect(await tooSmall(page, '#intro'), 'accueil').toEqual([]);
    await page.tap('#go');
    await expect(page.locator('#intro')).toBeHidden({ timeout: 4000 });
    // bug : sous 600 px de large, les 14 boutons de la barre ne faisaient que 40 px de large
    expect(await tooSmall(page, '#bar'), 'barre d\'outils').toEqual([]);
    await page.tap('#gal');
    await page.tap('#galSave');
    await expect(page.locator('#galList li')).toHaveCount(1);
    // bug : fermer (40 px) et le nom du jardin (25 px de haut) étaient trop petits pour le doigt
    expect(await tooSmall(page, '#galerie'), 'galerie').toEqual([]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('polices embarquées : aucune requête hors du jeu, titres en Shippori Mincho', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', r => { if (!r.url().startsWith(baseURL ?? '') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url()); });
  await page.goto(URL_SEED);
  await page.evaluate(() => document.fonts.ready);
  await page.click('#go'); await sleep(300);
  expect(await page.evaluate(() => document.fonts.check('700 24px "Shippori Mincho"') && document.fonts.check('400 16px "Zen Kaku Gothic New"'))).toBe(true);
  expect(await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')).sort()))
    .toEqual(expect.arrayContaining(['Shippori Mincho', 'Zen Kaku Gothic New']));
  expect(outside, 'rien ne part vers un service tiers').toEqual([]);
});

test('mouvements réduits : ni fondu ni animation d\'ouverture de la galerie', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(URL_SEED);
  await page.click('#go');
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('intro') as HTMLElement).transitionDuration)).toBe('0s');
  await page.keyboard.press('g');
  await expect(page.locator('#galerie')).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('galerie') as HTMLElement).animationName)).toBe('none');
  await ctx.close();
});
