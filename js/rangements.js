// Rangements (armoires, casiers…) et positions des bouteilles sur le plan de cave.
// Règles : une place ne contient qu'une bouteille ; un vin n'a jamais plus de positions que de bouteilles en cave.
import { db, nettoyerRangement } from './db.js';
import { MODELES_CAVES } from './modeles-caves.js';

export const TYPES_RANGEMENT = [
  ['armoire', 'Armoire à vin'], ['casier', 'Casier'], ['cave', 'Cave'], ['autre', 'Autre']
];
export const MAX_ETAGERES = 40;
export const MAX_PLACES = 60;
// Disposition tête-bêche : bouteilles par couche (culs + cols) et couches superposées.
export const MIN_PAR_COUCHE = 2;
export const MAX_PAR_COUCHE = 40;
export const MAX_COUCHES = 6;

const maintenant = () => new Date().toISOString();

// Nom affiché d'une étagère : son nom, sinon « Étagère 3 » (l'indice 0 est celle du haut).
export const nomEtagere = (rangement, indice) => {
  const e = rangement.etageres[indice];
  return (e && e.nom) || (e && e.base ? 'Base' : `Étagère ${indice + 1}`);
};
// Base de la cave : étagère marquée `base: true`, toujours la dernière.
export const aBase = (rangement) => rangement.etageres.some((e) => e.base);
export const nbClayettes = (rangement) => rangement.etageres.filter((e) => !e.base).length;

export const totalPlaces = (rangement) => rangement.etageres.reduce((s, e) => s + e.places, 0);

/* ---------- Disposition tête-bêche ---------- */
// Pour la place p d'une étagère : couche 0 = couche du bas ; i pair = cul, i impair = col.
export const estTeteBeche = (rangement) => rangement.disposition === 'tetebeche';
export function infoPlace(etagere, p) {
  const parCouche = etagere.parCouche || etagere.places;
  const i = p % parCouche;
  return { couche: Math.floor(p / parCouche), i, orientation: i % 2 === 0 ? 'cul' : 'col' };
}
// Nombre de places « culs » et « cols » d'un rangement tête-bêche.
export function comptesCulsCols(rangement) {
  let culs = 0; let cols = 0;
  for (const e of rangement.etageres) {
    culs += (e.couches || 1) * Math.ceil(e.parCouche / 2);
    cols += (e.couches || 1) * Math.floor(e.parCouche / 2);
  }
  return { culs, cols };
}

/* ---------- Lecture ---------- */

export const listerRangements = async () => (await db.rangements.toArray()).map(nettoyerRangement).sort((a, b) => a.ordre - b.ordre || a.id - b.id);
export const listerPositions = () => db.positions.toArray();

// Positions d'un vin, avec le rangement correspondant.
export async function positionsDuVin(vinId) {
  const positions = await db.positions.where('vinId').equals(vinId).sortBy('id');
  const rangements = await db.rangements.bulkGet(positions.map((p) => p.rangementId));
  return positions.map((position, i) => ({ position, rangement: rangements[i] })).filter((x) => x.rangement);
}

// Bouteilles de la cave pas encore placées : [{ vin, ligne, nonPlacees }].
export async function bouteillesNonPlacees(elementsCave, positions) {
  const compte = {};
  positions.forEach((p) => { compte[p.vinId] = (compte[p.vinId] || 0) + 1; });
  return elementsCave
    .map(({ vin, ligne }) => ({ vin, ligne, nonPlacees: ligne.quantite - (compte[vin.id] || 0) }))
    .filter((x) => x.nonPlacees > 0);
}

/* ---------- Écriture ---------- */

// Vérifie qu'une place existe dans le rangement.
const placeValide = (rangement, etagere, place) =>
  etagere >= 0 && etagere < rangement.etageres.length && place >= 0 && place < rangement.etageres[etagere].places;

// Pose une bouteille sur une place vide. Lève une Error (message en français) si c'est impossible.
export async function placerBouteille(vinId, rangementId, etagere, place) {
  await db.transaction('rw', db.rangements, db.positions, db.cave, async () => {
    const rangement = await db.rangements.get(rangementId);
    if (!rangement || !placeValide(rangement, etagere, place)) throw new Error("Cette place n'existe pas.");
    const occupee = await db.positions.where('[rangementId+etagere+place]').equals([rangementId, etagere, place]).first();
    if (occupee) throw new Error('Cette place est déjà occupée.');
    const ligne = await db.cave.where('vinId').equals(vinId).first();
    const deja = await db.positions.where('vinId').equals(vinId).count();
    if (!ligne || deja >= ligne.quantite) throw new Error('Toutes les bouteilles de ce vin sont déjà placées.');
    await db.positions.add({ rangementId, etagere, place, vinId, dateRangement: maintenant() });
  });
}

// Déplace une bouteille : place vide = déplacement, place occupée = échange des deux bouteilles.
export async function deplacerBouteille(positionId, rangementId, etagere, place) {
  await db.transaction('rw', db.rangements, db.positions, async () => {
    const position = await db.positions.get(positionId);
    const rangement = await db.rangements.get(rangementId);
    if (!position || !rangement || !placeValide(rangement, etagere, place)) throw new Error("Cette place n'existe pas.");
    const autre = await db.positions.where('[rangementId+etagere+place]').equals([rangementId, etagere, place]).first();
    if (autre && autre.id === position.id) return;
    if (autre) {
      await db.positions.update(autre.id, { rangementId: position.rangementId, etagere: position.etagere, place: position.place });
    }
    await db.positions.update(position.id, { rangementId, etagere, place });
  });
}

export const retirerPosition = (positionId) => db.positions.delete(positionId);

/* ---------- Rangements : création, modification, suppression ---------- */

export async function creerRangement({ nom, type, etageres, facade, disposition, modeleOrigine }) {
  const dernier = (await db.rangements.orderBy('ordre').last());
  return db.rangements.add({ nom, type, etageres, facade, disposition, modeleOrigine, ordre: dernier ? dernier.ordre + 1 : 0, createdAt: maintenant() });
}

// Positions qui ne rentrent plus dans une nouvelle configuration d'étagères.
export async function positionsHorsLimites(rangementId, etageres) {
  const positions = await db.positions.where('rangementId').equals(rangementId).toArray();
  return positions.filter((p) => p.etagere >= etageres.length || p.place >= etageres[p.etagere].places);
}

// Enregistre un rangement modifié. Les bouteilles hors limites deviennent « non placées ».
export async function modifierRangement(id, { nom, type, etageres, facade, disposition, modeleOrigine }) {
  await db.transaction('rw', db.rangements, db.positions, async () => {
    const horsLimites = await positionsHorsLimites(id, etageres);
    await db.positions.bulkDelete(horsLimites.map((p) => p.id));
    await db.rangements.update(id, { nom, type, etageres, facade, disposition, modeleOrigine });
  });
}

export async function supprimerRangement(id) {
  await db.transaction('rw', db.rangements, db.positions, async () => {
    await db.positions.where('rangementId').equals(id).delete();
    await db.rangements.delete(id);
  });
}

// Monte (-1) ou descend (+1) un rangement dans la liste.
export async function deplacerRangement(id, sens) {
  const liste = await listerRangements();
  const i = liste.findIndex((r) => r.id === id);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
  await db.transaction('rw', db.rangements, async () => {
    for (let k = 0; k < liste.length; k++) await db.rangements.update(liste[k].id, { ordre: k });
  });
}

/* ---------- Catalogue de modèles ---------- */

const comparer = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

// Marques triées (alphabétique, sans tenir compte de la casse).
export const listerMarques = () => [...new Set(MODELES_CAVES.map((m) => m.marque))].sort(comparer);

// Modèles d'une marque, triés.
export const listerModeles = (marque) =>
  MODELES_CAVES.filter((m) => m.marque === marque).sort((a, b) => comparer(a.modele, b.modele));

// Étagères d'un modèle. `estimee` = vrai quand la répartition est générée (donc à ajuster).
export function etageresDuModele(modele) {
  if (Array.isArray(modele.etageres) && modele.etageres.length > 0) {
    return { etageres: modele.etageres.map((e) => ({ nom: e.nom || '', places: e.places })), estimee: false, disposition: 'grille' };
  }
  const n = Math.max(1, modele.nbEtageres || 1);
  if (modele.disposition === 'tetebeche' && modele.parCouche && modele.couches) { // projection tête-bêche du catalogue
    const etageres = Array.from({ length: n }, () => ({ nom: '', parCouche: modele.parCouche, couches: modele.couches, places: modele.parCouche * modele.couches }));
    if (modele.base) { // base de la cave, en dernier
      etageres.push({ nom: '', base: true, parCouche: modele.base.parCouche, couches: modele.base.couches, places: modele.base.parCouche * modele.base.couches });
    }
    return { etageres, estimee: true, disposition: 'tetebeche' };
  }
  const base = Math.max(1, Math.floor(modele.capacite / n));
  const etageres = Array.from({ length: n }, () => ({ nom: '', places: base }));
  etageres[n - 1].places = Math.max(1, base + modele.capacite - base * n); // le reste va dans la dernière étagère
  return { etageres, estimee: true, disposition: 'grille' };
}

// Bouteilles de front (largeur d'une étagère) : 7 au plus, ou le plus grand nombre de places si c'est moins.
export const facadeParDefaut = (etageres) => Math.max(1, Math.min(7, Math.max(...etageres.map((e) => e.places))));
export const MAX_FACADE = 20;
export const facadeDe = (rangement) => (Number.isInteger(rangement.facade) && rangement.facade >= 1 ? rangement.facade : facadeParDefaut(rangement.etageres));

// Type de rangement correspondant au type du catalogue.
export const typeRangementDuModele = (modele) => (modele.type === 'autre' ? 'autre' : 'armoire');
