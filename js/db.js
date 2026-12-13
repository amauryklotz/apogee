// Base de données locale (IndexedDB, via Dexie) et toutes les opérations sur les données.
import Dexie from '../vendor/dexie.mjs';
import { lireConservation, ecrireConservation } from './prefs.js';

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
// champs.photo : miniature (Blob) facultative, issue du scan.
// destination : 'cave' (avec quantite et emplacement) ou 'souhaits'.
export async function ajouterVin(champs, destination, { quantite = 1, emplacement = '' } = {}) {
  return db.transaction('rw', db.vins, db.cave, db.souhaits, async () => {
    const vinId = await db.vins.add({
      ...champs, photo: champs.photo || null, createdAt: maintenant(), updatedAt: maintenant()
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

/* ---------- Fenêtres sourcées ---------- */

export const ajouterFenetre = (champs) => db.fenetres.add(champs);
export const supprimerFenetre = (id) => db.fenetres.delete(id);

// Marque une fenêtre comme référence (une seule par vin). fenetreId = null : retour au choix automatique.
export async function definirReference(vinId, fenetreId) {
  await db.fenetres.where('vinId').equals(vinId).modify((f) => { f.reference = f.id === fenetreId; });
}

// Toutes les fenêtres, rangées par vin : { vinId: [fenetre, ...] }.
export async function fenetresParVin() {
  const rangees = {};
  for (const f of await db.fenetres.toArray()) (rangees[f.vinId] ||= []).push(f);
  return rangees;
}

/* ---------- Sauvegarde : export / import ---------- */

// Blob <-> data URL (les photos sont stockées en data URL dans le fichier d'export).
function blobVersDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result);
    lecteur.onerror = () => reject(lecteur.error);
    lecteur.readAsDataURL(blob);
  });
}

function dataUrlVersBlob(dataUrl) {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(dataUrl);
  if (!m) return null;
  const binaire = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return new Blob([octets], { type: m[1] || 'image/jpeg' });
}

// Format 2 : photos en data URL, réglages non secrets. La clé API n'est jamais exportée.
export async function construireExport() {
  const data = {};
  for (const nom of TABLES) data[nom] = await db[nom].toArray();
  data.vins = await Promise.all(data.vins.map(async ({ photo, ...vin }) => (
    photo instanceof Blob ? { ...vin, photoDataUrl: await blobVersDataUrl(photo) } : vin
  )));
  return {
    app: 'apogee', format: 2, exportedAt: maintenant(),
    reglages: { conservation: lireConservation() }, data
  };
}

// Vérifie le contenu d'un fichier de sauvegarde. Renvoie un message d'erreur, ou null si tout va bien.
export function verifierSauvegarde(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'apogee') {
    return "Ce fichier n'est pas une sauvegarde Apogée.";
  }
  if (obj.format !== 1 && obj.format !== 2) {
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
      let lignes = obj.data[nom];
      if (nom === 'vins') {
        // Les data URL redeviennent des Blob.
        lignes = lignes.map(({ photoDataUrl, ...vin }) => (
          { ...vin, photo: (typeof photoDataUrl === 'string' && dataUrlVersBlob(photoDataUrl)) || null }
        ));
      }
      await db[nom].bulkAdd(lignes);
    }
  });
  if (obj.reglages && obj.reglages.conservation) ecrireConservation(obj.reglages.conservation);
}
