// Base de données locale (IndexedDB, via Dexie) et toutes les opérations sur les données.
import Dexie from '../vendor/dexie.mjs';

export const db = new Dexie('apogee');

// Version 1 du schéma : seuls les champs indexés sont listés ici.
db.version(1).stores({
  vins: '++id, domaine, cuvee, appellation, millesime, couleur, createdAt',
  cave: '++id, vinId',
  souhaits: '++id, vinId',
  fenetres: '++id, vinId',
  consommations: '++id, vinId, date'
});

const TABLES = ['vins', 'cave', 'souhaits', 'fenetres', 'consommations'];
const maintenant = () => new Date().toISOString();

/* ---------- Lecture ---------- */

// Associe chaque ligne (cave ou souhaits) à son vin.
async function avecVins(lignes) {
  const vins = await db.vins.bulkGet(lignes.map((l) => l.vinId));
  return lignes.map((ligne, i) => ({ ligne, vin: vins[i] })).filter((x) => x.vin);
}

export const listerCave = async () => avecVins(await db.cave.toArray());
export const listerSouhaits = async () => avecVins(await db.souhaits.toArray());

// Tout ce qu'il faut pour afficher la fiche d'un vin.
export async function lireFiche(id) {
  const vin = await db.vins.get(id);
  if (!vin) return null;
  const [cave, souhait, consommations, fenetres] = await Promise.all([
    db.cave.where('vinId').equals(id).first(),
    db.souhaits.where('vinId').equals(id).first(),
    db.consommations.where('vinId').equals(id).toArray(),
    db.fenetres.where('vinId').equals(id).toArray()
  ]);
  consommations.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return { vin, cave, souhait, consommations, fenetres };
}

/* ---------- Écriture ---------- */

// Ajoute un vin, et le range tout de suite en cave ou dans les souhaits.
// destination : 'cave' (avec quantite et emplacement) ou 'souhaits'.
export async function ajouterVin(champs, destination, { quantite = 1, emplacement = '' } = {}) {
  return db.transaction('rw', db.vins, db.cave, db.souhaits, async () => {
    const vinId = await db.vins.add({
      ...champs, photo: null, createdAt: maintenant(), updatedAt: maintenant()
    });
    if (destination === 'cave') {
      await db.cave.add({ vinId, quantite, emplacement, dateAjout: maintenant() });
    } else {
      await db.souhaits.add({ vinId, dateAjout: maintenant(), note: '' });
    }
    return vinId;
  });
}

// Modifie les champs d'un vin (et l'emplacement s'il est en cave).
export async function modifierVin(id, champs, emplacement) {
  await db.transaction('rw', db.vins, db.cave, async () => {
    await db.vins.update(id, { ...champs, updatedAt: maintenant() });
    if (emplacement !== undefined) {
      await db.cave.where('vinId').equals(id).modify({ emplacement });
    }
  });
}

// Met un vin en cave (le retire des souhaits). S'il y est déjà, ajoute des bouteilles.
export async function mettreEnCave(vinId, quantite, emplacement = '') {
  await db.transaction('rw', db.cave, db.souhaits, async () => {
    await db.souhaits.where('vinId').equals(vinId).delete();
    const ligne = await db.cave.where('vinId').equals(vinId).first();
    if (ligne) {
      await db.cave.update(ligne.id, { quantite: ligne.quantite + quantite });
    } else {
      await db.cave.add({ vinId, quantite, emplacement, dateAjout: maintenant() });
    }
  });
}

export async function mettreAuxSouhaits(vinId) {
  const deja = await db.souhaits.where('vinId').equals(vinId).first();
  if (!deja) await db.souhaits.add({ vinId, dateAjout: maintenant(), note: '' });
}

export async function ajouterBouteille(vinId) {
  await db.cave.where('vinId').equals(vinId).modify((l) => { l.quantite += 1; });
}

// Boit une bouteille : enregistre la consommation, décrémente, sort de la cave à 0.
export async function boireBouteille(vinId, note = '') {
  await db.transaction('rw', db.cave, db.consommations, async () => {
    const ligne = await db.cave.where('vinId').equals(vinId).first();
    if (!ligne) return;
    await db.consommations.add({ vinId, date: maintenant(), note });
    if (ligne.quantite <= 1) await db.cave.delete(ligne.id);
    else await db.cave.update(ligne.id, { quantite: ligne.quantite - 1 });
  });
}

// Supprime un vin et tout ce qui s'y rattache.
export async function supprimerVin(id) {
  await db.transaction('rw', db.vins, db.cave, db.souhaits, db.fenetres, db.consommations, async () => {
    await Promise.all([
      db.cave, db.souhaits, db.fenetres, db.consommations
    ].map((t) => t.where('vinId').equals(id).delete()));
    await db.vins.delete(id);
  });
}

/* ---------- Sauvegarde : export / import ---------- */

export async function construireExport() {
  const data = {};
  for (const nom of TABLES) data[nom] = await db[nom].toArray();
  return { app: 'apogee', format: 1, exportedAt: maintenant(), data };
}

// Vérifie le contenu d'un fichier de sauvegarde. Renvoie un message d'erreur, ou null si tout va bien.
export function verifierSauvegarde(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'apogee') {
    return "Ce fichier n'est pas une sauvegarde Apogée.";
  }
  if (obj.format !== 1) {
    return `Format de sauvegarde non pris en charge (${obj.format}). Mettez l'app à jour.`;
  }
  if (!obj.data || typeof obj.data !== 'object') return 'La sauvegarde est vide ou abîmée.';
  for (const nom of TABLES) {
    const lignes = obj.data[nom];
    if (!Array.isArray(lignes)) return `Il manque la liste « ${nom} » dans la sauvegarde.`;
    if (lignes.some((l) => !l || typeof l !== 'object' || Array.isArray(l))) {
      return `La liste « ${nom} » contient des éléments invalides.`;
    }
  }
  const idsVins = new Set(obj.data.vins.map((v) => v.id));
  const orphelin = ['cave', 'souhaits', 'fenetres', 'consommations']
    .some((nom) => obj.data[nom].some((l) => !idsVins.has(l.vinId)));
  if (orphelin) return 'La sauvegarde est incohérente (des lignes pointent vers des vins inconnus).';
  return null;
}

// Remplace toutes les données par celles de la sauvegarde, en une seule transaction.
export async function importerSauvegarde(obj) {
  await db.transaction('rw', db.vins, db.cave, db.souhaits, db.fenetres, db.consommations, async () => {
    for (const nom of TABLES) {
      await db[nom].clear();
      await db[nom].bulkAdd(obj.data[nom]);
    }
  });
}
