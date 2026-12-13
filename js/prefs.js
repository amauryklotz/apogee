// Petits réglages gardés dans localStorage (jamais exportés, sauf la conservation).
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

// Complétion automatique des fiches incomplètes (activée par défaut).
const CLE_COMPLETION = 'apogee-completion-auto';
export const lireCompletionAuto = () => localStorage.getItem(CLE_COMPLETION) !== 'non';
export const ecrireCompletionAuto = (actif) => localStorage.setItem(CLE_COMPLETION, actif ? 'oui' : 'non');
