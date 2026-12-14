// Journal des erreurs de scan, de complétion et de prix : 30 dernières entrées dans localStorage.
// Jamais la clé API, jamais l'image, jamais le contenu d'une réponse (seulement un court extrait de message d'erreur).
import { VERSION } from './version.js';

const CLE_JOURNAL = 'apogee-journal-scan';
const MAX_ENTREES = 30;
const MAX_MESSAGE = 200;

// Message court et sans donnée sensible : clé API et données d'image retirées, tronqué à 200 caractères.
export function nettoyerMessage(texte) {
  return String(texte ?? '')
    .replace(/sk-[A-Za-z0-9_-]{6,}/g, '[clé]')
    .replace(/data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]*/gi, '[image]')
    .replace(/[A-Za-z0-9+/=]{80,}/g, '[…]')
    .replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE);
}

export function lireJournal() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE_JOURNAL) || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

// entree : { etape: 'scan'|'completion'|'prix', statut, type, message, image: {largeur, hauteur, ko}, stopReason, duree (ms), tentative }
export function journaliser(entree) {
  const e = {
    date: new Date().toISOString(),
    etape: ['scan', 'completion', 'prix'].includes(entree.etape) ? entree.etape : 'scan',
    statut: Number.isInteger(entree.statut) ? entree.statut : null,
    type: String(entree.type || 'inconnu').slice(0, 30),
    message: nettoyerMessage(entree.message),
    image: entree.image ? { largeur: Number(entree.image.largeur) || 0, hauteur: Number(entree.image.hauteur) || 0, ko: Number(entree.image.ko) || 0 } : null,
    stopReason: entree.stopReason ? String(entree.stopReason).slice(0, 30) : null,
    duree: Number.isFinite(entree.duree) ? Math.round(entree.duree) : null,
    tentative: Number.isInteger(entree.tentative) ? entree.tentative : 1
  };
  try {
    localStorage.setItem(CLE_JOURNAL, JSON.stringify([...lireJournal(), e].slice(-MAX_ENTREES)));
  } catch { /* stockage plein ou indisponible : le journal est facultatif */ }
}

export const viderJournal = () => localStorage.removeItem(CLE_JOURNAL);

const dateLisible = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

// Une ligne lisible par entrée.
export function ligneJournal(e) {
  const image = e.image ? `${e.image.largeur}x${e.image.hauteur} px, ${e.image.ko} Ko` : 'sans image';
  return [dateLisible(e.date), e.etape, e.statut ? `HTTP ${e.statut}` : 'sans code', e.type, e.message || '-', image,
    `stop=${e.stopReason || '-'}`, e.duree === null ? '-' : `${(e.duree / 1000).toFixed(1)} s`, `essai ${e.tentative}`].join(' | ');
}

// Texte brut à envoyer : version, puis les entrées de la plus récente à la plus ancienne.
export function texteJournal() {
  const liste = lireJournal();
  return [`Apogée ${VERSION} - journal des erreurs (${liste.length})`, ...liste.slice().reverse().map(ligneJournal)].join('\n');
}
