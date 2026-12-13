// Statistiques de la cave : fonctions pures (aucun accès à la base ni au DOM).
import { COULEURS } from './util.js';

const PHASES = ['jeunesse', 'maturite', 'apogee', 'declin', 'passe'];

// Minuscules sans accents (clé de regroupement).
const cle = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Découpe le champ cépages : virgules, point-virgule, « et », « / », « & », « + ». Pourcentages ignorés.
export function decouperCepages(texte) {
  return String(texte ?? '')
    .replace(/\(?\d+(?:[.,]\d+)?\s*%\)?/g, ' ')
    .split(/\s*(?:,|;|\/|&|\+)\s*|\s+et\s+/i)
    .map((c) => c.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((c) => majuscule(c.toLowerCase()));
}

// Prix par bouteille connu pour un élément de la cave.
const prixAchat = (x) => (typeof x.ligne.prixAchat === 'number' ? x.ligne.prixAchat : null);
const prixMarche = (x) => (x.vin.prixMarche && typeof x.vin.prixMarche.valeur === 'number' ? x.vin.prixMarche.valeur : null);

// Regroupe : clefs(x) donne les libellés d'un vin ; chaque libellé reçoit toutes les bouteilles du vin.
function regrouper(elements, clefs, vide) {
  const groupes = new Map();
  for (const x of elements) {
    const libelles = clefs(x);
    for (const libelle of (libelles.length ? libelles : [vide])) {
      const k = cle(libelle);
      if (!groupes.has(k)) groupes.set(k, { libelle, bouteilles: 0, valeur: 0, estimes: 0 });
      const g = groupes.get(k);
      g.bouteilles += x.ligne.quantite;
      const m = prixMarche(x);
      if (m !== null) { g.valeur += m * x.ligne.quantite; g.estimes += 1; }
    }
  }
  return [...groupes.values()];
}

const parNombrePuisNom = (a, b) => b.bouteilles - a.bouteilles || a.libelle.localeCompare(b.libelle, 'fr');

// elements : [{ vin, ligne, statut }]. Renvoie tous les totaux.
export function calculerStats(elements) {
  const total = { bouteilles: 0, references: elements.length, valeurAchat: 0, valeurMarche: 0, plusValue: 0,
    nbEstimes: 0, nbAvecAchat: 0, nbPlusValue: 0 };
  for (const x of elements) {
    const q = x.ligne.quantite;
    total.bouteilles += q;
    const a = prixAchat(x); const m = prixMarche(x);
    if (a !== null) { total.valeurAchat += a * q; total.nbAvecAchat += 1; }
    if (m !== null) { total.valeurMarche += m * q; total.nbEstimes += 1; }
    if (a !== null && m !== null) { total.plusValue += (m - a) * q; total.nbPlusValue += 1; }
  }

  const ordre = (liste, ordreFixe) => ordreFixe.map((k) => liste.find((g) => g.libelle === k)).filter(Boolean);

  const parCouleur = ordre(regrouper(elements, (x) => [x.vin.couleur || 'Autre'], 'Autre'), COULEURS);
  const parStatut = PHASES.map((ph) => {
    const g = regrouper(elements.filter((x) => x.statut.phase === ph), () => [ph], ph)[0];
    return g ? { ...g, phase: ph, libelle: elements.find((x) => x.statut.phase === ph).statut.libelle } : null;
  }).filter(Boolean);

  const parRegion = regrouper(elements, (x) => (x.vin.region ? [x.vin.region.trim()] : []), 'Région non renseignée').sort(parNombrePuisNom);
  const appellations = regrouper(elements, (x) => (x.vin.appellation ? [x.vin.appellation.trim()] : []), 'Appellation non renseignée').sort(parNombrePuisNom);
  const top = appellations.slice(0, 10);
  const reste = appellations.slice(10);
  const parAppellation = reste.length
    ? [...top, { libelle: 'Autres', autres: true, bouteilles: reste.reduce((s, g) => s + g.bouteilles, 0),
      valeur: reste.reduce((s, g) => s + g.valeur, 0), estimes: reste.reduce((s, g) => s + g.estimes, 0) }]
    : top;
  const parCepage = regrouper(elements, (x) => decouperCepages(x.vin.cepages), 'Non renseigné').sort(parNombrePuisNom);

  const millesimes = regrouper(elements.filter((x) => x.vin.millesime), (x) => [String(x.vin.millesime)], '').sort((a, b) => Number(a.libelle) - Number(b.libelle));
  const nonMillesimes = regrouper(elements.filter((x) => !x.vin.millesime), () => ['Non millésimé'], '')[0] || null;

  return { total, parCouleur, parStatut, parRegion, parAppellation, parCepage, parMillesime: millesimes, nonMillesime: nonMillesimes };
}
