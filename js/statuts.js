// La cave avec le statut de dégustation de chaque vin (partagé par la liste, le plan et les statistiques).
import { listerCave, fenetresParVin } from './db.js';
import { calculerStatut } from './estimation.js';
import { lireConservation } from './prefs.js';

// Renvoie [{ vin, ligne, statut }].
export async function caveAvecStatuts() {
  const elements = await listerCave();
  const fenetres = await fenetresParVin();
  const conservation = lireConservation();
  const aujourdhui = new Date();
  for (const x of elements) {
    x.statut = calculerStatut(x.vin, { cave: x.ligne, fenetres: fenetres[x.vin.id] || [], conservation, aujourdhui });
  }
  return elements;
}
