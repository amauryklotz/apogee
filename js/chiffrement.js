// Chiffrement de la clé API pour la sauvegarde (Web Crypto) : mot de passe -> PBKDF2-SHA-256 -> AES-GCM 256.
// Le mot de passe n'est ni stocké ni journalisé : il n'existe que le temps de l'appel.
const ITERATIONS = 310000;
const ITERATIONS_MIN = 100000;
const ITERATIONS_MAX = 2000000; // borne contre un fichier piégé qui bloquerait l'appareil
export const MOT_DE_PASSE_MIN = 8;

const enc = new TextEncoder();

export function versBase64(octets) {
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s);
}
export function depuisBase64(texte) {
  const s = atob(texte);
  const octets = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) octets[i] = s.charCodeAt(i);
  return octets;
}

async function deriverCle(motDePasse, sel, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(motDePasse), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sel, iterations, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

// Renvoie l'objet à mettre dans l'export sous « cleApi ».
export async function chiffrerCle(cleApi, motDePasse) {
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cle = await deriverCle(motDePasse, sel, ITERATIONS);
  const donnees = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, enc.encode(cleApi)));
  return { v: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, sel: versBase64(sel), iv: versBase64(iv), donnees: versBase64(donnees) };
}

// Forme attendue d'un bloc « cleApi » (avant tout calcul).
export function cleApiValide(b) {
  if (!b || typeof b !== 'object' || b.v !== 1 || b.kdf !== 'PBKDF2-SHA256') return false;
  if (!Number.isInteger(b.iterations) || b.iterations < ITERATIONS_MIN || b.iterations > ITERATIONS_MAX) return false;
  try {
    return depuisBase64(b.sel).length === 16 && depuisBase64(b.iv).length === 12 && depuisBase64(b.donnees).length > 16;
  } catch { return false; }
}

// Renvoie la clé API en clair, ou null si le mot de passe est mauvais (ou le bloc abîmé).
export async function dechiffrerCle(bloc, motDePasse) {
  if (!cleApiValide(bloc)) return null;
  try {
    const cle = await deriverCle(motDePasse, depuisBase64(bloc.sel), bloc.iterations);
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: depuisBase64(bloc.iv) }, cle, depuisBase64(bloc.donnees));
    return new TextDecoder().decode(clair);
  } catch { return null; }
}
