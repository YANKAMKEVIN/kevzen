// Captures de référence de l'interface (accueil, barre d'outils, galerie) sur ordinateur et iPhone SE.
// Stables d'une machine à l'autre : polices embarquées, Chromium sans hinting (playwright.config.ts),
// horloge figée (dates de la galerie), animations coupées, souris hors champ, et le jardin (canvas
// animé) masqué : c'est l'interface qu'on compare ici, pas le sable.
// Régénérer après un changement visuel VOULU : npx playwright test captures --update-snapshots
// (puis relire les images de tests/e2e/captures/).
import { devices, type BrowserContextOptions, type Page } from '@playwright/test';
import { test, expect, URL_SEED } from './helpers';

const strip = ({ defaultBrowserType: _, ...d }: (typeof devices)[string]): BrowserContextOptions => d;
const PROFILES: [string, BrowserContextOptions][] = [
  ['ordinateur', { viewport: { width: 1280, height: 800 } }],
  ['iphone-se', strip(devices['iPhone SE'])],
];
const FIXED = new Date('2026-11-28T21:30:00+01:00');

/** Polices prêtes, puis deux images dessinées : la page ne bouge plus. */
const settle = (page: Page): Promise<void> => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
});
const hideGarden = (page: Page): Promise<unknown> => page.addStyleTag({ content: '#g{visibility:hidden!important}' });

for (const [name, ctxOpts] of PROFILES) {
  test(`captures : ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(FIXED);
    await page.goto(URL_SEED);
    await page.waitForFunction(() => (__kz.art ?? 0) > 0, null, { timeout: 10_000 });
    await hideGarden(page);
    await page.mouse.move(0, 0);
    await settle(page);
    await expect(page).toHaveScreenshot(`${name}-accueil.png`, { mask: [page.locator('#ver')] });

    await page.click('#go');
    await expect(page.locator('#intro')).toBeHidden({ timeout: 4000 });
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await settle(page);
    await expect(page).toHaveScreenshot(`${name}-jardin.png`);

    await page.click('#gal');
    await page.click('#galSave');
    await page.locator('#galList .nm').fill('Jardin du soir');
    await page.locator('#galList .nm').press('Enter');
    await page.locator('#galMsg').evaluate(e => { e.textContent = ''; });
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await settle(page);
    await expect(page).toHaveScreenshot(`${name}-galerie.png`, { mask: [page.locator('#galList .th')] });
    await ctx.close();
  });
}
