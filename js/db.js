// Base de données locale (IndexedDB, via Dexie) et toutes les opérations sur les données.
import Dexie from '../vendor/dexie.mjs';
import { lireConservation, ecrireConservation, lirePreferences, restaurerPreferences } from './prefs.js';

export const db = new Dexie('apogee');

// Version 1 du schéma : seuls les champs indexés sont listés ici.
db.version(1).stores({
  vins: '++id, domaine, cuvee, appellation, millesime, couleur, createdAt',
  cave: '++id, vinId',
  souhaits: '++id, vinId',
  fenetres: '++id, vinId',
  consommations: '++id, vinId, date'
});

// Version 2 : plan de cave (rangements, positions). Les champs prixAchat (cave) et prixMarche (vins)
// ne sont pas indexés : les données de la version 1 restent telles quelles.
db.version(2).stores({
  rangements: '++id, ordre',
  positions: '++id, rangementId, vinId, [rangementId+etagere+place]'
});

// Version 3 : rien à indexer en plus. La mise à jour retire le nom automatique « Bas / zone de stockage »
// que la 1.2.0 donnait à une étagère : toutes les étagères sont numérotées « Étagère N » (sauf nom saisi).
const NOM_AUTO = 'Bas / zone de stockage';
export function nettoyerRangement(rangement) {
  if (rangement && Array.isArray(rangement.etageres)) {
    rangement.etageres.forEach((e) => { if (e.nom === NOM_AUTO) e.nom = ''; });
  }
  return rangement;
}
db.version(3).stores({}).upgrade((tx) => tx.table('rangements').toCollection().modify((r) => { nettoyerRangement(r); }));

const TABLES = ['vins', 'cave', 'souhaits', 'fenetres', 'consommations', 'rangements', 'positions'];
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
export async function ajouterVin(champs, destination, { quantite = 1, emplacement = '', prixAchat = null } = {}) {
  return db.transaction('rw', db.vins, db.cave, db.souhaits, async () => {
    const vinId = await db.vins.add({
      ...champs, photo: champs.photo || null, createdAt: maintenant(), updatedAt: maintenant()
    });
    if (destination === 'cave') {
      await db.cave.add({ vinId, quantite, emplacement, prixAchat, dateAjout: maintenant() });
    } else {
      await db.souhaits.add({ vinId, dateAjout: maintenant(), note: '' });
    }
    return vinId;
  });
}

// Modifie les champs d'un vin (et l'emplacement s'il est en cave).
// prixAchat : undefined = inchangé, null = effacé, nombre = nouveau prix par bouteille.
export async function modifierVin(id, champs, emplacement, prixAchat) {
  await db.transaction('rw', db.vins, db.cave, async () => {
    await db.vins.update(id, { ...champs, updatedAt: maintenant() });
    if (emplacement !== undefined) {
      await db.cave.where('vinId').equals(id).modify({ emplacement });
    }
    if (prixAchat !== undefined) {
      await db.cave.where('vinId').equals(id).modify({ prixAchat });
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
// Plan de cave : s'il y a alors plus de positions que de bouteilles, on retire une position
// (positionId si on la connaît, sinon la première). À 0, toutes les positions sont retirées.
export async function boireBouteille(vinId, note = '', { positionId = null } = {}) {
  await db.transaction('rw', db.cave, db.consommations, db.positions, async () => {
    const ligne = await db.cave.where('vinId').equals(vinId).first();
    if (!ligne) return;
    await db.consommations.add({ vinId, date: maintenant(), note });
    if (ligne.quantite <= 1) {
      await db.cave.delete(ligne.id);
      await db.positions.where('vinId').equals(vinId).delete();
      return;
    }
    const quantite = ligne.quantite - 1;
    await db.cave.update(ligne.id, { quantite });
    const positions = await db.positions.where('vinId').equals(vinId).sortBy('id');
    if (positions.length > quantite) {
      const choisie = positions.find((p) => p.id === positionId) || positions[0];
      await db.positions.delete(choisie.id);
    }
  });
}

// Supprime un vin et tout ce qui s'y rattache.
export async function supprimerVin(id) {
  await db.transaction('rw', db.vins, db.cave, db.souhaits, db.fenetres, db.consommations, db.positions, async () => {
    await Promise.all([
      db.cave, db.souhaits, db.fenetres, db.consommations, db.positions
    ].map((t) => t.where('vinId').equals(id).delete()));
    await db.vins.delete(id);
  });
}

/* ---------- Prix du marché ---------- */

export const enregistrerPrixMarche = (vinId, prixMarche) => db.vins.update(vinId, { prixMarche, updatedAt: maintenant() });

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

// Vrai si l'app ne contient encore rien (ni vin, ni rangement, ni envie) : cas d'une réinstallation.
export async function baseVide() {
  const [v, r, s] = await Promise.all([db.vins.count(), db.rangements.count(), db.souhaits.count()]);
  return v + r + s === 0;
}

// Format 3 (1.7.0 : champs facultatifs « preferences » et « cleApi », les lecteurs plus anciens les ignorent).
// Photos en data URL, préférences de la liste blanche, rangements, positions, prix.
// La clé API n'y figure jamais en clair : cleApiChiffree (bloc déjà chiffré, voir chiffrement.js) ou rien.
export async function construireExport({ cleApiChiffree = null } = {}) {
  const data = {};
  for (const nom of TABLES) data[nom] = await db[nom].toArray();
  data.vins = await Promise.all(data.vins.map(async ({ photo, ...vin }) => (
    photo instanceof Blob ? { ...vin, photoDataUrl: await blobVersDataUrl(photo) } : vin
  )));
  const sortie = {
    app: 'apogee', format: 3, exportedAt: maintenant(),
    reglages: { conservation: lireConservation() }, preferences: lirePreferences(), data
  };
  if (cleApiChiffree) sortie.cleApi = cleApiChiffree;
  return sortie;
}

// Vérifie le contenu d'un fichier de sauvegarde. Renvoie un message d'erreur, ou null si tout va bien.
export function verifierSauvegarde(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'apogee') {
    return "Ce fichier n'est pas une sauvegarde Apogée.";
  }
  if (![1, 2, 3].includes(obj.format)) {
    return `Format de sauvegarde non pris en charge (${obj.format}). Mettez l'app à jour.`;
  }
  if (!obj.data || typeof obj.data !== 'object') return 'La sauvegarde est vide ou abîmée.';
  for (const nom of TABLES) {
    // Les listes rangements et positions n'existent qu'à partir du format 3.
    if (obj.data[nom] === undefined && (nom === 'rangements' || nom === 'positions') && obj.format < 3) continue;
    const lignes = obj.data[nom];
    if (!Array.isArray(lignes)) return `Il manque la liste « ${nom} » dans la sauvegarde.`;
    if (lignes.some((l) => !l || typeof l !== 'object' || Array.isArray(l))) {
      return `La liste « ${nom} » contient des éléments invalides.`;
    }
  }
  const idsVins = new Set(obj.data.vins.map((v) => v.id));
  const orphelin = ['cave', 'souhaits', 'fenetres', 'consommations', 'positions']
    .some((nom) => (obj.data[nom] || []).some((l) => !idsVins.has(l.vinId)));
  if (orphelin) return 'La sauvegarde est incohérente (des lignes pointent vers des vins inconnus).';
  const idsRangements = new Set((obj.data.rangements || []).map((r) => r.id));
  if ((obj.data.positions || []).some((p) => !idsRangements.has(p.rangementId))) {
    return 'La sauvegarde est incohérente (des positions pointent vers des rangements inconnus).';
  }
  return null;
}

// Degré et contenance : nombre positif, sinon le champ est retiré (anciennes sauvegardes : absents).
function nettoyerNombres(vin) {
  const sortie = { ...vin };
  for (const nom of ['degre', 'contenance']) {
    if (sortie[nom] === undefined || sortie[nom] === null) continue;
    if (typeof sortie[nom] !== 'number' || !Number.isFinite(sortie[nom]) || sortie[nom] <= 0) delete sortie[nom];
  }
  return sortie;
}

// Remplace toutes les données par celles de la sauvegarde, en une seule transaction.
export async function importerSauvegarde(obj) {
  await db.transaction('rw', TABLES.map((nom) => db[nom]), async () => {
    for (const nom of TABLES) {
      await db[nom].clear();
      let lignes = obj.data[nom] || [];
      if (nom === 'rangements') lignes = lignes.map((r) => nettoyerRangement({ ...r, etageres: (r.etageres || []).map((e) => ({ ...e })) }));
      if (nom === 'vins') {
        // Les data URL redeviennent des Blob.
        // Les champs numériques ajoutés en 1.4.0 (degre, contenance) sont facultatifs : une valeur invalide est écartée.
        lignes = lignes.map(({ photoDataUrl, ...vin }) => (
          { ...nettoyerNombres(vin), photo: (typeof photoDataUrl === 'string' && dataUrlVersBlob(photoDataUrl)) || null }
        ));
      }
      await db[nom].bulkAdd(lignes);
    }
  });
  if (obj.preferences && typeof obj.preferences === 'object') {
    restaurerPreferences(obj.preferences, (obj.data.rangements || []).map((r) => r.id));
  } else if (obj.reglages && obj.reglages.conservation) {
    ecrireConservation(obj.reglages.conservation); // anciennes sauvegardes : seule la conservation existait
  }
}
