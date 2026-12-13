// Estimation de la fenêtre de dégustation. Fonctions pures : aucune lecture de la base ni du DOM,
// et la date « d'aujourd'hui » est un paramètre (pratique pour les tests).
import {
  GENERIQUES, APPELLATIONS, MILLESIMES, FACTEUR_GRAND_MILLESIME, FACTEUR_PETIT_MILLESIME,
  CONSERVATION, CONSERVATION_DEFAUT, MOTS_IGNORES
} from './garde.js';

/* ---------- Phases ---------- */

export const LIBELLES_PHASES = {
  jeunesse: 'En garde',
  maturite: 'Prêt à boire',
  apogee: 'À son apogée',
  declin: 'À boire vite',
  passe: 'Passé'
};

// Ordre d'urgence pour le tri « À boire » : le plus pressé d'abord.
export const URGENCE = { passe: 0, declin: 1, apogee: 2, maturite: 3, jeunesse: 4 };

/* ---------- Texte ---------- */

// Minuscules, sans accents, ponctuation remplacée par des espaces, expressions inutiles retirées.
export function normaliserTexte(texte) {
  let t = String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const mot of MOTS_IGNORES) {
    t = (' ' + t + ' ').split(' ' + mot + ' ').join(' ');
    t = t.replace(/\s+/g, ' ').trim();
  }
  return t;
}

// Vrai si `nom` apparaît dans `texte` en mots entiers (les deux sont déjà normalisés).
const contientMots = (texte, nom) => (' ' + texte + ' ').includes(' ' + nom + ' ');

// Cherche l'appellation la plus longue présente dans le texte. Renvoie { entree, nom } ou null.
function chercherEntree(texteNormalise) {
  let meilleur = null;
  for (const entree of APPELLATIONS) {
    for (const nom of entree.noms) {
      if (contientMots(texteNormalise, nom) && (!meilleur || nom.length > meilleur.nom.length)) {
        meilleur = { entree, nom };
      }
    }
  }
  return meilleur;
}

export function trouverAppellation(vin) {
  const direct = chercherEntree(normaliserTexte(vin.appellation));
  if (direct) return { ...direct, via: 'appellation' };
  // Rien dans l'appellation : on tente cuvée + domaine + région.
  const autre = chercherEntree(normaliserTexte(`${vin.cuvee ?? ''} ${vin.domaine ?? ''} ${vin.region ?? ''}`));
  return autre ? { ...autre, via: 'autre' } : null;
}

// Premier niveau (dans l'ordre de la table) dont un mot apparaît dans appellation + cuvée + domaine.
export function trouverNiveau(entree, vin) {
  if (!entree || !entree.niveaux) return null;
  const texte = normaliserTexte(`${vin.appellation ?? ''} ${vin.cuvee ?? ''} ${vin.domaine ?? ''} ${vin.classement ?? ''}`);
  return entree.niveaux.find((n) => n.mots.some((mot) => contientMots(texte, mot))) || null;
}

/* ---------- Calcul ---------- */

const minusculeInitiale = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// Libellé d'une conservation sans la température : « cave enterrée ou armoire à vin ».
function libelleConservation(conservation) {
  return minusculeInitiale(conservation.libelle.replace(/\s*\(.*\)\s*$/, ''));
}

function facteurMillesime(entree, vin, nomRetenu) {
  if (!entree || !vin.millesime) return { facteur: 1, effet: null };
  for (const regle of MILLESIMES) {
    if (!regle.regions.includes(entree.region)) continue;
    if (!regle.couleurs.includes(vin.couleur)) continue;
    if (regle.appellationsSeulement && !regle.appellationsSeulement.includes(nomRetenu)) continue;
    if (regle.grands.includes(vin.millesime)) return { facteur: FACTEUR_GRAND_MILLESIME, effet: 'grand' };
    if (regle.petits.includes(vin.millesime)) return { facteur: FACTEUR_PETIT_MILLESIME, effet: 'petit' };
  }
  return { facteur: 1, effet: null };
}

// Phase d'une estimation pour l'année `annee`.
export function phaseEstimation(a, annee) {
  if (annee < a.debut) return 'jeunesse';
  if (annee < a.apogeeDebut) return 'maturite';
  if (annee <= a.apogeeFin) return 'apogee';
  if (annee <= a.limite) return 'declin';
  return 'passe';
}

// Phase d'une fenêtre sourcée (début D, fin F) pour l'année `annee`.
export function phaseSourcee(debut, fin, annee) {
  if (annee < debut) return 'jeunesse';
  if (annee < fin) return 'apogee';
  if (annee === fin) return 'declin';
  return 'passe';
}

const anneeDe = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getFullYear();
};

// Estime la fenêtre d'un vin.
// vin : { appellation, cuvee, domaine, region, couleur, millesime, createdAt }
// options : { cave (ligne de la cave, pour dateAjout), conservation (id), aujourdhui (Date) }
export function estimerFenetre(vin, { cave = null, conservation = CONSERVATION_DEFAUT, aujourdhui = new Date() } = {}) {
  const couleur = vin.couleur;
  const trouve = trouverAppellation(vin);
  const entree = trouve ? trouve.entree : null;
  const niveau = trouverNiveau(entree, vin);
  const nonMillesime = !vin.millesime;

  // Choix du quadruplet de départ.
  let base = null;
  let sur = 'couleur';
  if (entree) {
    const candidats = nonMillesime
      ? [entree.nonMillesime?.[couleur], niveau?.vins?.[couleur], entree.vins?.[couleur]]
      : [niveau?.vins?.[couleur], entree.vins?.[couleur]];
    base = candidats.find(Boolean) || null;
    if (base) sur = 'appellation';
  }
  if (!base) base = GENERIQUES[couleur] || null;
  if (!base) { base = GENERIQUES['Autre']; sur = 'couleur'; }

  const { facteur: fMillesime, effet } = facteurMillesime(entree, vin, trouve && trouve.nom);
  const cons = CONSERVATION.find((c) => c.id === conservation)
    || CONSERVATION.find((c) => c.id === CONSERVATION_DEFAUT);
  const facteur = fMillesime * cons.facteur;

  // Durées arrondies, puis suite forcée croissante et positive.
  const durees = [];
  for (const d of base) {
    const v = Math.max(0, Math.round(d * facteur));
    durees.push(Math.max(v, durees.length ? durees[durees.length - 1] : 0));
  }

  // Années.
  const anneeEntree = (cave && anneeDe(cave.dateAjout)) || null;
  const anneeCreation = anneeDe(vin.createdAt);
  const anneeBase = nonMillesime
    ? (anneeEntree ?? anneeCreation ?? aujourdhui.getFullYear())
    : vin.millesime;
  const annees = {
    base: anneeBase,
    debut: anneeBase + durees[0],
    apogeeDebut: anneeBase + durees[1],
    apogeeFin: anneeBase + durees[2],
    limite: anneeBase + durees[3]
  };
  const anneeCourante = aujourdhui.getFullYear();
  const phase = phaseEstimation(annees, anneeCourante);

  // Explication lisible.
  const nomAffiche = trouve
    ? (trouve.via === 'appellation' && vin.appellation ? vin.appellation.trim()
      : trouve.nom.charAt(0).toUpperCase() + trouve.nom.slice(1))
    : '';
  const parties = [];
  if (sur === 'appellation') {
    parties.push(nomAffiche);
    if (niveau) parties.push(minusculeInitiale(niveau.libelle));
  } else if (entree) {
    parties.push(nomAffiche, "couleur seule (couleur non référencée pour cette appellation)");
  } else {
    parties.push('couleur seule (appellation non reconnue)');
  }
  if (nonMillesime) {
    parties.push(`non millésimé : compté depuis ${anneeEntree ? "l'entrée en cave" : "l'ajout du vin"} (${anneeBase})`);
  } else {
    const suffixe = effet === 'grand' ? ' (grand millésime)' : effet === 'petit' ? ' (millésime plus léger)' : '';
    parties.push(`millésime ${vin.millesime}${suffixe}`);
  }
  parties.push(libelleConservation(cons));

  return {
    type: 'estimation',
    durees, annees, phase, libelle: LIBELLES_PHASES[phase],
    sur, appellation: trouve ? trouve.nom : null, niveau: niveau ? niveau.libelle : null,
    facteurs: { millesime: fMillesime, conservation: cons.facteur },
    explication: 'Estimation à partir de : ' + parties.join(' · ')
  };
}

/* ---------- Fenêtres sourcées ---------- */

const PRIORITE_TYPE = { 'Domaine': 0, 'Guide ou critique': 1, 'Autre': 2 };
export const TYPES_SOURCE = ['Domaine', 'Guide ou critique', 'Autre'];

// Fenêtre de référence : celle marquée, sinon par type (Domaine > Guide > Autre), puis la plus récente.
export function choisirReference(fenetres) {
  if (!fenetres || fenetres.length === 0) return null;
  const marquee = fenetres.find((f) => f.reference);
  if (marquee) return marquee;
  const rang = (f) => (f.type in PRIORITE_TYPE ? PRIORITE_TYPE[f.type] : 99);
  return [...fenetres].sort((a, b) =>
    rang(a) - rang(b) || String(b.dateConsultation).localeCompare(String(a.dateConsultation)) || b.id - a.id)[0];
}

// Statut complet d'un vin : phase affichée, origine (source ou estimation), et l'estimation.
export function calculerStatut(vin, { cave = null, fenetres = [], conservation, aujourdhui = new Date() } = {}) {
  const estimation = estimerFenetre(vin, { cave, conservation, aujourdhui });
  const reference = choisirReference(fenetres);
  if (!reference) {
    return { phase: estimation.phase, libelle: estimation.libelle, origine: 'estimation', reference: null, estimation };
  }
  const phase = phaseSourcee(reference.anneeDebut, reference.anneeFin, aujourdhui.getFullYear());
  return { phase, libelle: LIBELLES_PHASES[phase], origine: 'source', reference, estimation };
}
