/** Bouton retour d'Android : ce qu'il fait selon ce qui est à l'écran (logique pure, testée). */

export type ActionRetour = 'quitter' | 'fermer' | 'arreter';

export interface EtatRetour {
  /** La galerie est ouverte. */
  galerie: boolean;
  /** Le jardinier invisible ratisse (« Méditer »), joueur entré dans le jardin. */
  medite: boolean;
}

/**
 * Le retour referme d'abord la galerie, puis arrête la méditation ; sinon il quitte l'appli
 * (le jardin en cours est gardé tout seul et revient à la prochaine ouverture).
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.galerie) return 'fermer';
  if (e.medite) return 'arreter';
  return 'quitter';
}
