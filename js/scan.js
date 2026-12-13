// Scan d'étiquette : réduction de la photo, appel à l'API Claude, lecture de la réponse.
// La clé API est passée en paramètre et n'est jamais affichée ni journalisée.
import { COULEURS } from './util.js';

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

const CHAMPS_LUS = ['domaine', 'cuvee', 'appellation', 'region', 'pays', 'couleur', 'millesime', 'cepages', 'mentions', 'remarques'];
// Champs qu'on n'a jamais le droit de déduire : ils doivent être lus sur l'étiquette.
const CHAMPS_NON_DEDUCTIBLES = ['domaine', 'cuvee', 'millesime'];

const CONSIGNE = `Tu lis l'étiquette d'une bouteille de vin sur la photo.
Réponds uniquement par un objet JSON, sans aucun autre texte, avec exactement ces clés :
${CHAMPS_LUS.map((c) => `"${c}"`).join(', ')}.
Chaque clé vaut un objet {"valeur": ..., "origine": ...} où "origine" est :
- "etiquette" si la valeur est écrite sur l'étiquette ;
- "deduit" si tu la déduis de tes connaissances (par exemple les cépages habituels de l'appellation ou du domaine, la région et le pays d'après l'appellation, la couleur d'après l'appellation ou la cuvée).
Règles :
- Ne déduis JAMAIS "millesime", "domaine" ni "cuvee" : ils doivent être lus sur l'étiquette, sinon {"valeur": null, "origine": "etiquette"}.
- Tu peux déduire "cepages", "region", "pays", "couleur" et "appellation" quand c'est raisonnablement sûr. Si tu n'es pas raisonnablement sûr, mets null.
- "couleur" : une seule de ces valeurs exactes : ${COULEURS.map((c) => `"${c}"`).join(', ')}.
- "millesime" : l'année en nombre entier (par exemple 2016), ou null.
- "mentions" : classement ou mentions particulières (« Grand Cru Classé », « 1er cru », « vendanges tardives », etc.).
- "remarques" : tout élément utile non classé ailleurs (très court), ou null.
- Ne recopie que ce qui est lisible ; ne rien inventer.`;

// Met la réponse sous la forme { champ: { valeur, origine } }.
// Ancien format (valeurs simples) : tout est considéré comme lu sur l'étiquette.
export function normaliserChamps(obj) {
  const sortie = {};
  for (const nom of CHAMPS_LUS) {
    let brut = obj[nom];
    let valeur = brut;
    let origine = 'etiquette';
    if (brut && typeof brut === 'object' && !Array.isArray(brut)) {
      valeur = brut.valeur;
      origine = brut.origine === 'deduit' ? 'deduit' : 'etiquette';
    }
    if (valeur === undefined || (typeof valeur === 'string' && valeur.trim() === '')) valeur = null;
    // Garde-fou : une valeur « déduite » pour domaine, cuvée ou millésime est écartée.
    if (origine === 'deduit' && CHAMPS_NON_DEDUCTIBLES.includes(nom)) valeur = null;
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
// Renvoie { appellation, region, pays, couleur, cepages } sous forme { valeur, origine: 'deduit' }.
export async function completerChamps(cle, connus) {
  const reponse = await appeler(cle, {
    model: MODELE, max_tokens: 400,
    messages: [{
      role: 'user',
      content: `Voici ce que je sais d'un vin (JSON) : ${JSON.stringify(connus)}
Déduis de tes connaissances les informations manquantes, seulement si c'est raisonnablement sûr :
"appellation", "region", "pays", "couleur" (une seule valeur parmi ${COULEURS.map((c) => `"${c}"`).join(', ')}) et "cepages" (assemblage habituel de l'appellation ou du domaine).
Ne touche jamais au domaine, à la cuvée ni au millésime.
Réponds uniquement par un objet JSON avec ces cinq clés ; mets null pour ce dont tu n'es pas raisonnablement sûr.`
    }]
  });
  const obj = extraireJson(premierTexte(reponse));
  if (!obj) throw new ErreurScan('illisible');
  const sortie = {};
  for (const nom of ['appellation', 'region', 'pays', 'couleur', 'cepages']) {
    let v = obj[nom];
    if (v && typeof v === 'object') v = v.valeur;
    sortie[nom] = typeof v === 'string' && v.trim() ? { valeur: v.trim(), origine: 'deduit' } : { valeur: null, origine: 'deduit' };
  }
  return sortie;
}
