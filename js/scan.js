// Scan d'étiquette : réduction de la photo, appel à l'API Claude, lecture de la réponse.
// La clé API est passée en paramètre et n'est jamais affichée ni journalisée.
import { COULEURS, lireNombre } from './util.js';

// Modèle utilisé pour lire les étiquettes : à changer ici si besoin.
export const MODELE = 'claude-sonnet-5-5';
const URL_API = 'https://api.anthropic.com/v1/messages';

const TAILLE_ENVOI = 1568; // plus grand côté de l'image envoyée
const TAILLE_MINIATURE = 480; // plus grand côté de la miniature gardée

// Erreur « attendue » avec un type, pour afficher un message clair.
export class ErreurScan extends Error {
  constructor(type, statut = null, detail = '') {
    super(type);
    // 'cle' | 'hors-ligne' | 'reseau' | 'invalide' | 'occupe' | 'http' | 'illisible' | 'image'
    // | 'recherche-web' | 'prix-introuvable' | 'annule'
    this.type = type;
    this.statut = statut;
    this.detail = detail; // message renvoyé par l'API pour un 400 (jamais la clé)
  }
}

export function messageErreur(erreur) {
  switch (erreur && erreur.type) {
    case 'cle': return "Aucune clé API enregistrée. Ajoutez-la dans les Réglages pour scanner une étiquette.";
    case 'hors-ligne': return "Vous êtes hors ligne : le scan a besoin d'Internet. Vous pouvez saisir le vin à la main.";
    case 'reseau': return "Impossible de joindre le service. Vérifiez votre connexion, puis réessayez.";
    case 'invalide': return 'Clé invalide';
    case 'occupe': return 'Service occupé, réessayez';
    case 'illisible': return 'Étiquette non reconnue';
    case 'image': return "Cette image n'a pas pu être lue. Essayez une autre photo.";
    case 'recherche-web': return 'La recherche web est désactivée dans la console Anthropic (Settings > Privacy / Web search)';
    case 'prix-introuvable': return 'Aucun prix fiable trouvé pour ce millésime';
    case 'annule': return 'Annulé';
    case 'http': return `Le service a répondu avec une erreur (code ${erreur.statut}).`;
    default: return 'Une erreur est survenue pendant le scan.';
  }
}

/* ---------- Image ---------- */

// Ouvre l'image en tenant compte de l'orientation EXIF.
async function ouvrirImage(fichier) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(fichier, { imageOrientation: 'from-image' });
    } catch { /* on essaie avec une balise <img> */ }
  }
  const url = URL.createObjectURL(fichier);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Dessine l'image réduite (plus grand côté = max) dans un canvas.
function dessinerReduit(image, max) {
  const largeur = image.width;
  const hauteur = image.height;
  const echelle = Math.min(1, max / Math.max(largeur, hauteur));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(largeur * echelle));
  canvas.height = Math.max(1, Math.round(hauteur * echelle));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // fond blanc pour les images transparentes
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const versBlob = (canvas, qualite) => new Promise((resolve, reject) => {
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encodage impossible'))), 'image/jpeg', qualite);
});

// Renvoie { base64 (image à envoyer, sans l'en-tête data:), miniature (Blob JPEG) }.
export async function preparerImage(fichier) {
  let image;
  try {
    image = await ouvrirImage(fichier);
  } catch {
    throw new ErreurScan('image');
  }
  try {
    const grande = dessinerReduit(image, TAILLE_ENVOI);
    const base64 = grande.toDataURL('image/jpeg', 0.85).split(',')[1];
    const miniature = await versBlob(dessinerReduit(image, TAILLE_MINIATURE), 0.8);
    return { base64, miniature };
  } catch {
    throw new ErreurScan('image');
  } finally {
    if (image.close) image.close();
  }
}

/* ---------- Appel à l'API ---------- */

// signal : AbortSignal facultatif (pour annuler un lot de recherches de prix).
export async function appeler(cle, corps, signal) {
  if (!navigator.onLine) throw new ErreurScan('hors-ligne');
  let reponse;
  try {
    reponse = await fetch(URL_API, {
      method: 'POST',
      headers: {
        'x-api-key': cle,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify(corps),
      signal
    });
  } catch {
    throw new ErreurScan(signal && signal.aborted ? 'annule' : 'reseau');
  }
  if (reponse.status === 401) throw new ErreurScan('invalide', 401);
  if (reponse.status === 429 || reponse.status === 529) throw new ErreurScan('occupe', reponse.status);
  if (!reponse.ok) {
    let detail = '';
    if (reponse.status === 400) {
      try { detail = String((await reponse.json()).error.message || ''); } catch { /* corps illisible */ }
    }
    throw new ErreurScan('http', reponse.status, detail);
  }
  try {
    return await reponse.json();
  } catch {
    throw new ErreurScan(signal && signal.aborted ? 'annule' : 'illisible');
  }
}

// Premier bloc « text » de la réponse.
const premierTexte = (reponse) => {
  const bloc = Array.isArray(reponse && reponse.content) ? reponse.content.find((b) => b.type === 'text') : null;
  return bloc ? String(bloc.text || '') : '';
};

// Vérifie la clé avec une requête minuscule. Renvoie normalement sans erreur si la clé est valide.
export async function testerCle(cle) {
  await appeler(cle, {
    model: MODELE, max_tokens: 16,
    messages: [{ role: 'user', content: 'Réponds simplement : OK' }]
  });
}

const CHAMPS_LUS = ['domaine', 'cuvee', 'appellation', 'region', 'pays', 'couleur', 'millesime', 'cepages',
  'degre', 'contenance', 'classement', 'elevage', 'certification', 'temperatureService', 'accords'];
// Champs qu'on n'a jamais le droit de déduire : ils doivent être lus sur l'étiquette.
const CHAMPS_NON_DEDUCTIBLES = ['domaine', 'cuvee', 'millesime', 'degre', 'contenance', 'classement', 'elevage', 'certification'];
// Champs toujours déduits (jamais présentés comme lus).
const CHAMPS_TOUJOURS_DEDUITS = ['temperatureService', 'accords'];

const CONSIGNE = `Tu lis l'étiquette d'une bouteille de vin sur la photo.
Réponds uniquement par un objet JSON, sans autre texte, avec exactement ces clés :
${CHAMPS_LUS.map((c) => `"${c}"`).join(', ')}.
Chaque clé vaut {"valeur": ..., "origine": ...}, "origine" valant "etiquette" (écrit sur l'étiquette) ou "deduit" (tiré de tes connaissances).
Règles :
- Ne déduis JAMAIS ces champs, lis-les sur l'étiquette (origine "etiquette"), sinon {"valeur": null, "origine": "etiquette"} : "domaine", "cuvee", "millesime" (entier, ex. 2016), "degre" (nombre en % vol., ex. 13.5), "contenance" (nombre en cl, ex. 75), "classement" (ex. « Grand Cru Classé en 1855 », « 1er Cru », « Cru Bourgeois », « Grand Cru »), "elevage" (ex. « 18 mois en fût de chêne »), "certification" (ex. « Bio », « Biodynamie », « HVE »). Le degré et la contenance figurent presque toujours sur l'étiquette.
- Tu peux déduire (origine "deduit") "cepages", "region", "pays", "couleur" et "appellation" quand c'est raisonnablement sûr, sinon null. "couleur" : une seule valeur exacte parmi ${COULEURS.map((c) => `"${c}"`).join(', ')}.
- Toujours déduits (origine "deduit") : "temperatureService" (ex. « 16–18 °C ») et "accords" (2 à 4 accords mets-vins, texte court séparé par des virgules).
- Ne rien inventer.`;

// Texte court : une chaîne, ou une liste jointe par des virgules. Renvoie null si vide.
export function texteCourt(v) {
  const t = Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean).join(', ') : (typeof v === 'string' ? v : '');
  return t.trim() === '' ? null : t.trim();
}

// Degré plausible (% vol.) ou null.
export function degrePlausible(v) {
  const n = lireNombre(v);
  return n !== null && n >= 0.5 && n <= 25 ? n : null;
}

// Contenance en cl, ou null. Accepte « 75 cl », « 0,75 l », « 750 ml ».
export function contenancePlausible(v) {
  let n = lireNombre(v);
  if (n === null) return null;
  if (typeof v === 'string') {
    if (/\bml\b/i.test(v)) n /= 10;
    else if (/\bl\b/i.test(v) && !/cl/i.test(v)) n *= 100;
  }
  return n >= 5 && n <= 1500 ? n : null;
}

// Met la réponse sous la forme { champ: { valeur, origine } }.
// Ancien format (valeurs simples) : tout est considéré comme lu sur l'étiquette. L'ancienne clé « mentions » devient « classement ».
export function normaliserChamps(obj) {
  const sortie = {};
  for (const nom of CHAMPS_LUS) {
    let brut = nom === 'classement' && obj.classement === undefined ? obj.mentions : obj[nom];
    let valeur = brut;
    let origine = 'etiquette';
    if (brut && typeof brut === 'object' && !Array.isArray(brut)) {
      valeur = brut.valeur;
      origine = brut.origine === 'deduit' ? 'deduit' : 'etiquette';
    }
    if (valeur === undefined || (typeof valeur === 'string' && valeur.trim() === '')) valeur = null;
    // Garde-fou : une valeur « déduite » pour un champ qui doit être lu est écartée.
    if (origine === 'deduit' && CHAMPS_NON_DEDUCTIBLES.includes(nom)) valeur = null;
    if (CHAMPS_TOUJOURS_DEDUITS.includes(nom)) origine = 'deduit';
    if (nom === 'degre') valeur = degrePlausible(valeur);
    if (nom === 'contenance') valeur = contenancePlausible(valeur);
    if (['classement', 'elevage', 'certification', 'temperatureService', 'accords'].includes(nom)) valeur = texteCourt(valeur);
    sortie[nom] = { valeur, origine };
  }
  return sortie;
}

// Extrait le premier objet {…} du texte et le lit. Renvoie null si illisible.
export function extraireJson(texte) {
  const debut = texte.indexOf('{');
  const fin = texte.lastIndexOf('}');
  if (debut === -1 || fin <= debut) return null;
  try {
    const obj = JSON.parse(texte.slice(debut, fin + 1));
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
  } catch {
    return null;
  }
}

// Envoie l'image à Claude et renvoie les champs lus (objet), ou lève une ErreurScan.
export async function lireEtiquette(cle, base64) {
  const reponse = await appeler(cle, {
    model: MODELE, max_tokens: 1024,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
        { type: 'text', text: CONSIGNE }
      ]
    }]
  });
  const obj = extraireJson(premierTexte(reponse));
  if (!obj) throw new ErreurScan('illisible');
  return normaliserChamps(obj);
}

// Complète les champs manquants à partir de ceux déjà remplis (appel texte seul, sans image).
// connus : objet { domaine, cuvee, appellation, region, pays, couleur, millesime, cepages } (valeurs non vides).
// Renvoie { appellation, region, pays, couleur, cepages, temperatureService, accords, degre } sous forme { valeur, origine: 'deduit' }.
// Le degré est une valeur typique de l'appellation, pas la valeur lue. Classement, élevage et certification ne sont jamais déduits.
export async function completerChamps(cle, connus) {
  const reponse = await appeler(cle, {
    model: MODELE, max_tokens: 500,
    messages: [{
      role: 'user',
      content: `Voici ce que je sais d'un vin (JSON) : ${JSON.stringify(connus)}
Déduis de tes connaissances les informations manquantes, seulement si c'est raisonnablement sûr :
"appellation", "region", "pays", "couleur" (une seule valeur parmi ${COULEURS.map((c) => `"${c}"`).join(', ')}), "cepages" (assemblage habituel de l'appellation ou du domaine),
"temperatureService" (ex. « 16–18 °C »), "accords" (2 à 4 accords mets-vins, texte court séparé par des virgules) et "degre" (degré d'alcool typique en % vol., nombre).
Ne touche jamais au domaine, à la cuvée ni au millésime.
Réponds uniquement par un objet JSON avec ces huit clés ; mets null pour ce dont tu n'es pas raisonnablement sûr.`
    }]
  });
  const obj = extraireJson(premierTexte(reponse));
  if (!obj) throw new ErreurScan('illisible');
  const sortie = {};
  for (const nom of ['appellation', 'region', 'pays', 'couleur', 'cepages', 'temperatureService', 'accords', 'degre']) {
    let v = obj[nom];
    if (v && typeof v === 'object' && !Array.isArray(v)) v = v.valeur;
    if (nom === 'degre') v = degrePlausible(v);
    else v = texteCourt(v);
    sortie[nom] = { valeur: v ?? null, origine: 'deduit' };
  }
  return sortie;
}
