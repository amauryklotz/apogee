// Mémoire de navigation : écran d'origine d'une fiche (pour le bouton retour) et retour depuis une fiche.
let origine = '#/vins';
let precedent = '';

// Appelé par le routeur à chaque changement d'écran.
export function noterRoute(chemin) {
  if (/^\/(cave|vins(\/historique|\/envies)?)$/.test(chemin)) origine = `#${chemin}`;
  precedent = chemin;
}
// Où ramène le bouton retour d'une fiche (ou d'un écran qui en dépend).
export const retourOrigine = () => origine;
// Vrai si l'écran affiché vient d'être ouvert depuis une fiche (la recherche et les filtres sont alors conservés).
// À lire pendant l'affichage de l'écran, avant que le routeur ne note la route suivante.
export const venaitDUneFiche = () => /^\/(vin|modifier)\/\d+$/.test(precedent);
