// Un simple toucher du sable (souris, doigt ou Espace au clavier) sans glisser ne trace rien :
// il ne doit ni ajouter un « Annuler » qui ne fait rien, ni effacer ce que « Rétablir » pouvait refaire.
import { devices, type BrowserContextOptions, type Page } from '@playwright/test';
import { test, expect, sleep, snap, changed, drag, freeSpot, swipe, touchTap, touchEl, watchErrors, URL_SEED, enter } from './helpers';

const strip = ({ defaultBrowserType: _, ...d }: (typeof devices)[string]): BrowserContextOptions => d;
const stacks = (page: Page): Promise<[number, number]> => page.evaluate(() => [__kz.G.undoS.length, __kz.G.redoS.length] as [number, number]);

test('clic sur le sable sans glisser : rien à annuler, Rétablir gardé (râteau et lissage)', async ({ page }) => {
  await enter(page);
  const [x, y] = await freeSpot(page);
  await snap(page);
  await page.mouse.click(x, y); await sleep(250);
  expect(await changed(page), 'un clic ne creuse rien').toBe(0);
  expect(await stacks(page), 'un clic n\'ajoute pas de pas d\'annulation').toEqual([0, 0]);
  await expect(page.locator('#undo')).toBeDisabled();

  // un vrai trait, annulé : Rétablir est prêt
  await drag(page, [[200, 600], [700, 560]]);
  expect(await stacks(page)).toEqual([1, 0]);
  await page.click('#undo'); await sleep(150);
  expect(await stacks(page)).toEqual([0, 1]);
  await expect(page.locator('#redo')).toBeEnabled();

  // un clic de râteau, puis de lissage (touche 3) : Rétablir est toujours là
  await page.mouse.click(x, y); await sleep(200);
  await page.keyboard.press('3');
  await page.mouse.click(x, y); await sleep(200);
  expect(await stacks(page), 'les clics n\'effacent pas Rétablir').toEqual([0, 1]);
  await expect(page.locator('#redo')).toBeEnabled();
  await page.click('#redo'); await sleep(150);
  expect(await stacks(page), 'le trait annulé revient').toEqual([1, 0]);

  // un appui long sans bouger (souris enfoncée immobile) ne compte pas non plus
  await page.keyboard.press('1');
  await page.mouse.move(x, y); await page.mouse.down(); await sleep(600); await page.mouse.up(); await sleep(150);
  expect(await stacks(page), 'appui immobile : rien à annuler').toEqual([1, 0]);
});

test('toucher le sable au doigt sans glisser : Rétablir gardé ; un glissé reste annulable', async ({ browser }) => {
  const ctx = await browser.newContext(strip(devices['Pixel 7']));
  const tel = await ctx.newPage();
  const errs = watchErrors(tel);
  const cdp = await ctx.newCDPSession(tel);
  await tel.goto(URL_SEED);
  await touchEl(tel, cdp, '#go');
  await expect(tel.locator('#intro')).toBeHidden({ timeout: 4000 });
  await swipe(cdp, [[60, 300], [300, 380]]);
  expect(await stacks(tel), 'un glissé = un pas d\'annulation').toEqual([1, 0]);
  await touchEl(tel, cdp, '#undo'); await sleep(150);
  const [x, y] = await freeSpot(tel);
  await snap(tel);
  for (let i = 0; i < 3; i++) await touchTap(cdp, x, y);
  expect(await changed(tel), 'des touchers ne creusent rien').toBe(0);
  expect(await stacks(tel), 'des touchers n\'effacent pas Rétablir').toEqual([0, 1]);
  await expect(tel.locator('#redo')).toBeEnabled();
  expect(errs).toEqual([]);
  await ctx.close();
});

test('Espace appuyée puis relâchée sans flèche : rien à annuler', async ({ page }) => {
  await enter(page);
  await drag(page, [[200, 600], [700, 560]]);
  await page.click('#undo'); await sleep(150);
  await page.locator('#g').focus();
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('g');
  await snap(page);
  await page.keyboard.down(' '); await sleep(400); await page.keyboard.up(' '); await sleep(150);
  expect(await changed(page), 'Espace seule ne creuse rien').toBe(0);
  expect(await stacks(page), 'Espace seule : Rétablir gardé').toEqual([0, 1]);
});
