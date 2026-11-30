import { afterEach, describe, expect, it } from 'vitest';
import { lite, MIN_CAP, nextCap, quality, SLOW_MS, trackFrame } from '../../src/render/quality';

afterEach(() => { quality.auto = false; quality.sum = 0; quality.n = 0; });

describe('qualité automatique (appli Android)', () => {
  it('baisse la résolution par paliers quand les images sont lentes, jamais sous le dernier palier', () => {
    expect(nextCap(SLOW_MS + 10, 2)).toBe(1.5);
    expect(nextCap(SLOW_MS + 10, 1.5)).toBe(1);
    expect(nextCap(SLOW_MS + 10, 1)).toBe(MIN_CAP);
    expect(nextCap(SLOW_MS + 10, MIN_CAP)).toBe(MIN_CAP);
    expect(nextCap(16.7, 2)).toBe(2);
  });

  it('le grain ne disparaît qu’au dernier palier', () => {
    expect(lite(2)).toBe(false);
    expect(lite(1)).toBe(false);
    expect(lite(MIN_CAP)).toBe(true);
  });

  it('coupée dans le navigateur : rien ne change', () => {
    for (let i = 0; i < 300; i++) expect(trackFrame(100, 2)).toBeNull();
  });

  it('mesure ~2 s avant de décider, puis repart de zéro', () => {
    quality.auto = true;
    let cap: number | null = null;
    for (let i = 0; i < 10 && cap === null; i++) cap = trackFrame(333, 2);
    expect(cap).toBe(1.5);
    expect(quality.n).toBe(0);
    for (let i = 0; i < 120; i++) expect(trackFrame(16.7, 1.5)).toBeNull();
  });

  it('ignore les écarts aberrants (retour de veille)', () => {
    quality.auto = true;
    expect(trackFrame(5000, 2)).toBeNull();
    expect(quality.n).toBe(0);
  });
});
