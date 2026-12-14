// Complétion des fiches incomplètes (sur action de l'utilisateur seulement) : pour chaque vin auquel il manque cépages, région, pays ou couleur,
// un appel texte seul à Claude déduit ces champs. Seuls les champs VIDES sont remplis ; domaine, cuvée et millésime
// ne sont jamais touchés. Les champs remplis sont notés dans vin.origines (« deduit »).
import { db } from './db.js';
import { lireCleApi } from './prefs.js';
import { completerChamps, ErreurScan } from './scan.js';
import { COULEURS } from './util.js';
import { toast } from './ui.js';

const MAX_ESSAIS = 3;
const CHAMPS_DEDUCTIBLES = ['cepages', 'region', 'pays', 'couleur', 'temperatureService', 'accords', 'degre'];
// Version du jeu de champs complétés : les fiches déjà traitées avec une version plus ancienne redeviennent candidates (1.4.0 : service et degré).
const VERSION_COMPLETION = 2;

const vide = (v) => v === undefined || v === null || String(v).trim() === '';
const manque = (vin, nom) => (nom === 'couleur' ? !COULEURS.includes(vin.couleur) : vide(vin[nom]));

// Applique la réponse de l'IA aux seuls champs vides du vin. Renvoie { modifs, origines } ; tout champ ajouté est marqué « déduit ».
function appliquerDeduction(vin, deduit) {
  const modifs = {};
  const origines = { ...(vin.origines || {}) };
  for (const nom of ['region', 'pays', 'cepages', 'temperatureService', 'accords', 'degre']) {
    const v = deduit[nom] && deduit[nom].valeur;
    if (v !== null && v !== undefined && v !== '' && vide(vin[nom])) { modifs[nom] = v; origines[nom] = 'deduit'; }
  }
  const c = deduit.couleur && deduit.couleur.valeur;
  if (c && COULEURS.includes(c) && !COULEURS.includes(vin.couleur)) { modifs.couleur = c; origines.couleur = 'deduit'; }
  return { modifs, origines };
}

// Empreinte des champs du vin : si elle change, le vin est de nouveau candidat.
export const signature = (vin) => ['domaine', 'cuvee', 'appellation', 'millesime', 'region', 'pays', 'couleur', 'cepages']
  .map((n) => String(vin[n] ?? '').trim()).join('|');

// Un vin est à traiter s'il manque un champ déductible, s'il a de quoi identifier le vin,
// et si une tentative précédente ne l'en dispense pas.
export function aCompleter(vin) {
  if (!CHAMPS_DEDUCTIBLES.some((n) => manque(vin, n))) return false;
  if (vide(vin.domaine) && vide(vin.cuvee) && vide(vin.appellation)) return false;
  const a = vin.completionAuto;
  if (!a || a.v !== VERSION_COMPLETION) return true;
  if (a.statut === 'erreur') return (a.essais || 1) < MAX_ESSAIS;
  return a.signature !== signature(vin); // « ok » ou « rien » : seulement si un champ a changé
}

let enCours = false;

function bandeau(n) {
  let el = document.getElementById('bandeau-completion');
  if (n === null) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'bandeau-completion'; el.className = 'bandeau-completion'; el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = `Complétion de ${n} ${n > 1 ? 'fiches' : 'fiche'}…`;
}

// Liste des vins candidats (tous, sans limite).
export async function vinsACompleter() {
  return (await db.vins.toArray()).filter(aCompleter);
}

// Lance le traitement en lot (bouton des Réglages). options.limite : nombre maximum de vins (null = pas de limite).
// Renvoie { traites, completes }. Ne fait rien sans clé, hors ligne ou si un traitement est déjà en cours.
export async function lancerCompletion({ limite = null } = {}) {
  if (enCours) return { traites: 0, completes: 0 };
  const cle = lireCleApi();
  if (!cle || !navigator.onLine) return { traites: 0, completes: 0 };
  enCours = true;
  let traites = 0;
  let completes = 0;
  let erreurArret = null;
  try {
    let vins = await vinsACompleter();
    if (limite !== null) vins = vins.slice(0, limite);
    if (!vins.length) return { traites: 0, completes: 0 };
    bandeau(vins.length);
    for (const vin of vins) { // un par un
      const connus = {};
      for (const nom of ['domaine', 'cuvee', 'appellation', 'region', 'pays', 'cepages']) if (!vide(vin[nom])) connus[nom] = String(vin[nom]).trim();
      if (vin.millesime) connus.millesime = vin.millesime;
      if (COULEURS.includes(vin.couleur)) connus.couleur = vin.couleur;
      let statut = 'rien';
      let modifs = {};
      let origines = {};
      try {
        const deduit = await completerChamps(cle, connus);
        ({ modifs, origines } = appliquerDeduction(vin, deduit));
        if (Object.keys(modifs).length) statut = 'ok';
      } catch (erreur) {
        const type = erreur instanceof ErreurScan ? erreur.type : 'autre';
        // Clé ou crédit : on arrête tout le lot, sans rien noter.
        if (type === 'invalide' || type === 'credit' || (type === 'http' && erreur.statut === 400)) { erreurArret = erreur; break; }
        const essais = ((vin.completionAuto && vin.completionAuto.statut === 'erreur' && vin.completionAuto.essais) || 0) + 1;
        await db.vins.update(vin.id, { completionAuto: { date: new Date().toISOString(), statut: 'erreur', essais, signature: signature(vin), v: VERSION_COMPLETION } });
        traites++;
        if (['hors-ligne', 'reseau', 'delai', 'occupe', 'serveur'].includes(type)) { erreurArret = erreur; break; }
        continue;
      }
      const apres = { ...vin, ...modifs };
      await db.vins.update(vin.id, {
        ...modifs, origines,
        completionAuto: { date: new Date().toISOString(), statut, essais: 0, signature: signature(apres), v: VERSION_COMPLETION }
      });
      traites++;
      if (statut === 'ok') completes++;
    }
  } finally {
    enCours = false;
    bandeau(null);
  }
  if (completes > 0) {
    toast(`${completes} ${completes > 1 ? 'fiches complétées' : 'fiche complétée'} (infos déduites, à vérifier)`);
    document.dispatchEvent(new Event('apogee:completion'));
  }
  return { traites, completes, erreur: erreurArret };
}

// Complète un seul vin (étape 1 du bouton « Actualiser » de la fiche). Ne remplit que les champs vides.
// Renvoie le nombre d'infos complétées (0 si rien à faire). Lève une ErreurScan si l'appel échoue.
export async function completerVin(vinId) {
  const vin = await db.vins.get(vinId);
  if (!vin || !CHAMPS_DEDUCTIBLES.some((n) => manque(vin, n))) return 0;
  if (vide(vin.domaine) && vide(vin.cuvee) && vide(vin.appellation)) return 0;
  const connus = {};
  for (const nom of ['domaine', 'cuvee', 'appellation', 'region', 'pays', 'cepages']) if (!vide(vin[nom])) connus[nom] = String(vin[nom]).trim();
  if (vin.millesime) connus.millesime = vin.millesime;
  if (COULEURS.includes(vin.couleur)) connus.couleur = vin.couleur;
  const deduit = await completerChamps(lireCleApi(), connus);
  const { modifs, origines } = appliquerDeduction(vin, deduit);
  const n = Object.keys(modifs).length;
  await db.vins.update(vin.id, {
    ...modifs, origines,
    completionAuto: { date: new Date().toISOString(), statut: n ? 'ok' : 'rien', essais: 0, signature: signature({ ...vin, ...modifs }), v: VERSION_COMPLETION }
  });
  return n;
}
