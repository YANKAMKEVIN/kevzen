import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { shortcutFor, setArrow, anyArrow, stepCursor, KEY_SPEED, KEY_SPEED_FINE, type KeyInput, type Held } from '../../src/ui/keys';

const key = (k: string, o: Partial<KeyInput> = {}): KeyInput => ({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...o });
const held = (o: Partial<Held> = {}): Held => ({ left: false, right: false, up: false, down: false, fine: false, ...o });

describe('raccourcis', () => {
  test('chaque touche du README a son raccourci', () => {
    expect(shortcutFor(key('1'))).toBe('rake');
    expect(shortcutFor(key('2'))).toBe('stone');
    expect(shortcutFor(key('3'))).toBe('smooth');
    expect(shortcutFor(key('z'))).toBe('undo');
    expect(shortcutFor(key('Z', { shiftKey: true }))).toBe('redo');
    expect(shortcutFor(key('y', { ctrlKey: true }))).toBe('redo');
    expect(shortcutFor(key('n'))).toBe('new');
    expect(shortcutFor(key('m'))).toBe('auto');
    expect(shortcutFor(key('g'))).toBe('gallery');
  });

  test('majuscules (verrouillage) comme minuscules', () => {
    expect(shortcutFor(key('N'))).toBe('new');
    expect(shortcutFor(key('G'))).toBe('gallery');
    expect(shortcutFor(key('M'))).toBe('auto');
  });

  test('Ctrl+Z, Cmd+Z annulent ; Cmd+Maj+Z, Ctrl+Y rétablissent', () => {
    expect(shortcutFor(key('z', { ctrlKey: true }))).toBe('undo');
    expect(shortcutFor(key('z', { metaKey: true }))).toBe('undo');
    expect(shortcutFor(key('Z', { metaKey: true, shiftKey: true }))).toBe('redo');
    expect(shortcutFor(key('y', { metaKey: true }))).toBe('redo');
    expect(shortcutFor(key('y'))).toBeNull();
  });

  test('bug : Ctrl+1 (onglet), Cmd+G (rechercher), Ctrl+N, Ctrl+M restent au navigateur', () => {
    for (const k of ['1', '2', '3', 'g', 'n', 'm'])
      for (const mod of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) expect(shortcutFor(key(k, mod)), `${k} ${JSON.stringify(mod)}`).toBeNull();
    expect(shortcutFor(key('z', { altKey: true }))).toBeNull();
  });

  test('bug : une touche gardée enfoncée ne compose pas trente jardins (seuls Annuler / Rétablir se répètent)', () => {
    for (const k of ['1', '2', '3', 'g', 'n', 'm']) expect(shortcutFor(key(k, { repeat: true })), k).toBeNull();
    expect(shortcutFor(key('z', { repeat: true }))).toBe('undo');
    expect(shortcutFor(key('Z', { repeat: true, shiftKey: true }))).toBe('redo');
    expect(shortcutFor(key('y', { repeat: true, ctrlKey: true }))).toBe('redo');
  });

  test('les autres touches (flèches, Espace, Entrée, Échap, Tab) ne sont pas des raccourcis', () => {
    for (const k of ['ArrowLeft', ' ', 'Enter', 'Escape', 'Tab', 'a', '4', 'Shift']) expect(shortcutFor(key(k)), k).toBeNull();
  });
});

describe('curseur du clavier', () => {
  test('setArrow : les quatre flèches, et rien d\'autre', () => {
    const h = held();
    expect(setArrow(h, 'ArrowLeft', true)).toBe(true); expect(h.left).toBe(true);
    expect(setArrow(h, 'ArrowRight', true)).toBe(true); expect(h.right).toBe(true);
    expect(setArrow(h, 'ArrowUp', true)).toBe(true); expect(h.up).toBe(true);
    expect(setArrow(h, 'ArrowDown', true)).toBe(true); expect(h.down).toBe(true);
    expect(setArrow(h, 'ArrowLeft', false)).toBe(true); expect(h.left).toBe(false);
    expect(setArrow(h, 'z', true)).toBe(false);
    expect(setArrow(h, ' ', true)).toBe(false);
  });

  test('anyArrow : deux flèches opposées s\'annulent', () => {
    expect(anyArrow(held())).toBe(false);
    expect(anyArrow(held({ left: true }))).toBe(true);
    expect(anyArrow(held({ left: true, right: true }))).toBe(false);
    expect(anyArrow(held({ left: true, right: true, up: true }))).toBe(true);
  });

  test('une image à 60 i/s avance de KEY_SPEED, Maj de KEY_SPEED_FINE', () => {
    const p = { x: 100, y: 100 };
    expect(stepCursor(p, held({ right: true }), 1, 1000, 1000)).toBe(true);
    expect(p).toEqual({ x: 100 + KEY_SPEED, y: 100 });
    stepCursor(p, held({ up: true, fine: true }), 1, 1000, 1000);
    expect(p.y).toBeCloseTo(100 - KEY_SPEED_FINE);
    expect(KEY_SPEED_FINE).toBeLessThan(KEY_SPEED);
  });

  test('l\'avance suit le temps écoulé (dt) : même distance à 30 et à 120 i/s', () => {
    const a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
    for (let i = 0; i < 30; i++) stepCursor(a, held({ right: true }), 2, 9999, 9999);
    for (let i = 0; i < 120; i++) stepCursor(b, held({ right: true }), .5, 9999, 9999);
    expect(a.x).toBeCloseTo(b.x);
  });

  test('diagonale à la même vitesse qu\'une droite', () => {
    const p = { x: 500, y: 500 };
    stepCursor(p, held({ right: true, down: true }), 1, 1000, 1000);
    expect(Math.hypot(p.x - 500, p.y - 500)).toBeCloseTo(KEY_SPEED);
  });

  test('ne sort jamais du jardin', () => {
    const p = { x: 3, y: 3 };
    for (let i = 0; i < 100; i++) stepCursor(p, held({ left: true, up: true }), 3, 400, 300);
    expect(p).toEqual({ x: 0, y: 0 });
    for (let i = 0; i < 500; i++) stepCursor(p, held({ right: true, down: true }), 3, 400, 300);
    expect(p).toEqual({ x: 400, y: 300 });
  });

  test('sans flèche (ou flèches opposées), rien ne bouge', () => {
    const p = { x: 10, y: 20 };
    expect(stepCursor(p, held(), 1, 100, 100)).toBe(false);
    expect(stepCursor(p, held({ left: true, right: true, up: true, down: true }), 1, 100, 100)).toBe(false);
    expect(p).toEqual({ x: 10, y: 20 });
  });
});

describe('page', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

  test('aucune police ni ressource chargée depuis un service tiers', () => {
    expect(html).not.toMatch(/https?:\/\//);
  });

  test('la barre d\'outils est hors d\'atteinte tant que l\'accueil est affiché, l\'accueil a le focus', () => {
    expect(html).toMatch(/<div class="bar" id="bar" inert>/);
    expect(html).toMatch(/id="go" autofocus/);
  });

  test('le jardin dit au lecteur d\'écran comment le jouer au clavier', () => {
    expect(html).toMatch(/<canvas id="g" role="application" aria-label="[^"]*Flèches[^"]*Espace[^"]*">/);
  });
});
