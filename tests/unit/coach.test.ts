import { describe, expect, test } from 'vitest';
import { MOOD_KEYS } from '../../src/core/config';
import { COACH_KEY, markCoached, needsCoach } from '../../src/storage/coach';
import { MOOD_GLYPHS } from '../../src/ui/glyphs';
import { blockedStore, memStore } from './helpers';

describe('premier geste guidé', () => {
  test('la main se montre tant qu\'aucun trait n\'a été fait sur cet appareil', () => {
    const st = memStore();
    expect(needsCoach(st, false)).toBe(true);
    expect(markCoached(st)).toBe(true);
    expect(st.getItem(COACH_KEY)).toBe('1');
    expect(needsCoach(st, false)).toBe(false);
  });

  test('un jardin repris prouve que le joueur sait ratisser : pas de main', () => {
    expect(needsCoach(memStore(), true)).toBe(false);
  });

  test('stockage bloqué ou plein : la main se montre, rien ne plante', () => {
    expect(needsCoach(blockedStore, false)).toBe(true);
    expect(markCoached(blockedStore)).toBe(false);
    expect(needsCoach(null, false)).toBe(true);
    expect(markCoached(null)).toBe(false);
    const full = memStore({}, 3);
    expect(markCoached(full)).toBe(false);
    expect(needsCoach(full, false)).toBe(true);
  });

  test('la clé du guide ne touche pas aux réglages versionnés', () => {
    const st = memStore({ 'kevzen.sauvegarde': '{"version":1,"mood":"nuit","sound":false}' });
    markCoached(st);
    expect(st.getItem('kevzen.sauvegarde')).toBe('{"version":1,"mood":"nuit","sound":false}');
  });
});

describe('lumières : jamais la couleur seule', () => {
  test('chaque lumière a son propre signe', () => {
    const paths = MOOD_KEYS.map(k => MOOD_GLYPHS[k].d);
    for (const d of paths) expect(d.length).toBeGreaterThan(10);
    expect(new Set(paths).size).toBe(MOOD_KEYS.length);
  });

  test('l\'encre du signe suit la clarté de la pastille', () => {
    expect(MOOD_GLYPHS.aube.ink).toBe('sombre');
    expect(MOOD_GLYPHS.midi.ink).toBe('sombre');
    expect(MOOD_GLYPHS.nuit.ink).toBe('clair');
  });
});
