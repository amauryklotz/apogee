// Petits réglages gardés dans localStorage. Seules les préférences de la liste blanche en bas de fichier sont exportées.
import { CONSERVATION, CONSERVATION_DEFAUT } from './garde.js';

const CLE_CONSERVATION = 'apogee-conservation';
const CLE_API = 'apogee-cle-api';

// Id de la conservation choisie (« cave » par défaut).
export function lireConservation() {
  const id = localStorage.getItem(CLE_CONSERVATION);
  return CONSERVATION.some((c) => c.id === id) ? id : CONSERVATION_DEFAUT;
}

export function ecrireConservation(id) {
  if (CONSERVATION.some((c) => c.id === id)) localStorage.setItem(CLE_CONSERVATION, id);
}

// Clé API Claude : uniquement sur cet appareil, ne jamais l'afficher, l'exporter ni la journaliser.
export const lireCleApi = () => (localStorage.getItem(CLE_API) || '').trim();
export const ecrireCleApi = (cle) => localStorage.setItem(CLE_API, cle.trim());
export const effacerCleApi = () => localStorage.removeItem(CLE_API);

/* ---------- Préférences exportées dans la sauvegarde (liste blanche) ---------- */
// Seules ces clés de localStorage entrent dans l'export, avec une valeur de forme connue.
// Tout le reste est exclu d'office : clé API, journal des erreurs, date du dernier export, marqueurs techniques,
// et toute future clé ajoutée sans être déclarée ici.
const VALEURS = {
  conservation: (v) => CONSERVATION.some((c) => c.id === v),
  vue: (v) => v === 'face' || v === '3d',
  vides: (v) => v === 'oui' || v === 'non',
  cote: (v) => v === 'culs' || v === 'cols',
  masque: (v) => v === '1'
};
const PREFERENCES = [
  { cle: 'apogee-conservation', valide: VALEURS.conservation },
  { cle: 'apogee-plan-vue', valide: VALEURS.vue },
  { cle: 'apogee-plan3d-vides', valide: VALEURS.vides },
  { motif: /^apogee-cote-\d+$/, valide: VALEURS.cote, parRangement: true },
  { motif: /^apogee-projection-masquee-\d+$/, valide: VALEURS.masque, parRangement: true },
  { motif: /^apogee-choix-modele-masque-\d+$/, valide: VALEURS.masque, parRangement: true }
];
const regle = (cle) => PREFERENCES.find((p) => (p.cle ? p.cle === cle : p.motif.test(cle)));

// { clé: valeur } de toutes les préférences autorisées actuellement présentes.
export function lirePreferences() {
  const sortie = {};
  for (let i = 0; i < localStorage.length; i++) {
    const cle = localStorage.key(i);
    const r = regle(cle);
    const valeur = localStorage.getItem(cle);
    if (r && r.valide(valeur)) sortie[cle] = valeur;
  }
  return sortie;
}

// Remplace les préférences actuelles par celles de la sauvegarde. Les clés inconnues ou aux valeurs invalides
// sont ignorées ; les préférences par rangement ne sont gardées que si le rangement existe dans la sauvegarde.
export function restaurerPreferences(preferences, idsRangements) {
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) return;
  const existants = new Set(idsRangements.map(String));
  const aEffacer = [];
  for (let i = 0; i < localStorage.length; i++) if (regle(localStorage.key(i))) aEffacer.push(localStorage.key(i));
  aEffacer.forEach((c) => localStorage.removeItem(c));
  for (const [cle, valeur] of Object.entries(preferences)) {
    const r = regle(cle);
    if (!r || typeof valeur !== 'string' || !r.valide(valeur)) continue;
    if (r.parRangement && !existants.has(cle.match(/(\d+)$/)[1])) continue;
    localStorage.setItem(cle, valeur);
  }
}
