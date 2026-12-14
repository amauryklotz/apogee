// Scan d'étiquette : réduction de la photo, appel à l'API Claude, lecture de la réponse.
// La clé API est passée en paramètre et n'est jamais affichée ni journalisée.
import { COULEURS, lireNombre } from './util.js';
import { journaliser } from './journal.js';

// Modèle utilisé pour lire les étiquettes : à changer ici si besoin.
export const MODELE = 'claude-sonnet-5-5';
const URL_API = 'https://api.anthropic.com/v1/messages';

const TAILLE_ENVOI = 1568; // plus grand côté de l'image envoyée
const TAILLE_MINIATURE = 480; // plus grand côté de la miniature gardée

// Réglages réseau. Un test peut les raccourcir avec window.__apogeeScan = { delaiMs, pauseMs }.
const reglagesReseau = () => ({ delaiMs: 60000, pauseMs: 1500, ...(globalThis.__apogeeScan || {}) });

// Erreur « attendue » avec un type, pour afficher un message clair.
export class ErreurScan extends Error {
  constructor(type, statut = null, detail = '') {
    super(type);
    // 'cle' | 'hors-ligne' | 'reseau' | 'delai' | 'invalide' | 'credit' | 'occupe' | 'serveur' | 'http'
    // | 'incomplet' (réponse tronquée ou JSON invalide) | 'illisible' (JSON valide mais étiquette vide)
    // | 'image' | 'recherche-web' | 'prix-introuvable' | 'annule'
    this.type = type;
    this.statut = statut;
    this.detail = detail; // message renvoyé par l'API pour un 400 (jamais la clé)
    this.stopReason = null;
    this.duree = null;
  }
}

export function messageErreur(erreur) {
  switch (erreur && erreur.type) {
    case 'cle': return "Aucune clé API enregistrée. Ajoutez-la dans les Réglages pour scanner une étiquette.";
    case 'hors-ligne': return "Vous êtes hors ligne : le scan a besoin d'Internet. Vous pouvez saisir le vin à la main.";
    case 'reseau': return "Pas de réseau : impossible de joindre le service. Vérifiez votre connexion.";
    case 'delai': return "Délai dépassé : le service n'a pas répondu à temps.";
    case 'invalide': return 'Clé invalide';
    case 'credit': return "Crédit épuisé sur votre compte Anthropic : ajoutez du crédit dans la console.";
    case 'occupe': return "Serveur surchargé : réessayez dans un instant.";
    case 'serveur': return `Le serveur a un problème (code ${erreur.statut}). Réessayez dans un instant.`;
    case 'incomplet': return "Réponse incomplète du service. Réessayez.";
    case 'illisible': return "Je n'arrive pas à lire l'étiquette : rapprochez-vous, évitez les reflets, cadrez l'étiquette entière.";
    case 'image': return "Cette image n'a pas pu être lue. Essayez une autre photo.";
    case 'recherche-web': return 'La recherche web est désactivée dans la console Anthropic (Settings > Privacy / Web search)';
    case 'prix-introuvable': return 'Aucun prix fiable trouvé pour ce millésime';
    case 'annule': return 'Annulé';
    case 'http': return `Le service a répondu avec une erreur (code ${erreur.statut}).`;
    default: return 'Une erreur est survenue pendant le scan.';
  }
}

/* ---------- Image ---------- */

// Ouvre l'image en tenant compte de l'orientation EXIF. Repli sur <img> + decode() si createImageBitmap échoue (HEIC, iOS ancien).
async function ouvrirImage(fichier) {
  if (window.createImageBitmap) {
    try {
      const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
      if (bitmap.width > 0 && bitmap.height > 0) return bitmap;
    } catch { /* on essaie avec une balise <img> */ }
  }
  const url = URL.createObjectURL(fichier);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('image vide');
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Dessine l'image réduite (plus grand côté = max) dans un canvas.
function dessinerReduit(image, max) {
  const largeur = image.width || image.naturalWidth;
  const hauteur = image.height || image.naturalHeight;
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

const PETITE_IMAGE = 600; // en dessous, on prévient que la photo est petite

// Renvoie { base64 (image à envoyer, sans l'en-tête data:), miniature (Blob JPEG), info: { largeur, hauteur, ko }, petite }.
// info = taille de l'image ENVOYÉE (px et Ko), pour le journal ; petite = la photo d'origine fait moins de 600 px.
export async function preparerImage(fichier) {
  let image;
  try {
    image = await ouvrirImage(fichier);
  } catch {
    throw new ErreurScan('image');
  }
  try {
    const origine = Math.max(image.width || image.naturalWidth, image.height || image.naturalHeight);
    const grande = dessinerReduit(image, TAILLE_ENVOI);
    const base64 = grande.toDataURL('image/jpeg', 0.85).split(',')[1];
    const miniature = await versBlob(dessinerReduit(image, TAILLE_MINIATURE), 0.8);
    const info = { largeur: grande.width, hauteur: grande.height, ko: Math.round(base64.length * 0.75 / 1024) };
    return { base64, miniature, info, petite: origine < PETITE_IMAGE };
  } catch {
    throw new ErreurScan('image');
  } finally {
    if (image.close) image.close();
  }
}

/* ---------- Appel à l'API ---------- */

const ATTENTE = (ms, signal) => new Promise((resolve, reject) => {
  const fin = () => { clearTimeout(t); reject(new ErreurScan('annule')); };
  const t = setTimeout(() => { if (signal) signal.removeEventListener('abort', fin); resolve(); }, ms);
  if (signal) { if (signal.aborted) fin(); else signal.addEventListener('abort', fin, { once: true }); }
});

// Une seule tentative, avec un délai maximal (AbortController). Renvoie le JSON de la réponse ou lève une ErreurScan.
async function tenter(cle, corps, signal, delaiMs) {
  if (signal && signal.aborted) throw new ErreurScan('annule');
  const controleur = new AbortController();
  let delaiAtteint = false;
  const abandon = () => controleur.abort();
  if (signal) signal.addEventListener('abort', abandon, { once: true });
  const minuteur = setTimeout(() => { delaiAtteint = true; controleur.abort(); }, delaiMs);
  const cause = () => (delaiAtteint ? 'delai' : (signal && signal.aborted ? 'annule' : null));
  try {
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
        signal: controleur.signal
      });
    } catch {
      throw new ErreurScan(cause() || 'reseau'); // coupure, DNS, pas de réseau : jamais « illisible »
    }
    if (reponse.status === 401) throw new ErreurScan('invalide', 401);
    if (reponse.status === 429 || reponse.status === 529) throw new ErreurScan('occupe', reponse.status);
    if ([500, 502, 503, 504].includes(reponse.status)) throw new ErreurScan('serveur', reponse.status);
    if (!reponse.ok) {
      let detail = '';
      if (reponse.status === 400) {
        try { detail = String((await reponse.json()).error.message || ''); } catch { /* corps illisible */ }
      }
      if (reponse.status === 400 && /credit/i.test(detail)) throw new ErreurScan('credit', 400, detail);
      throw new ErreurScan('http', reponse.status, detail);
    }
    try {
      return await reponse.json();
    } catch {
      // Corps coupé en route (coupure ou délai) ou non JSON : réponse incomplète, pas une étiquette illisible.
      throw new ErreurScan(cause() || 'incomplet', 200);
    }
  } finally {
    clearTimeout(minuteur);
    if (signal) signal.removeEventListener('abort', abandon);
  }
}

const REPRENABLES = ['occupe', 'serveur', 'reseau', 'delai'];

// Ajoute une entrée au journal (étape connue seulement). Jamais de clé, d'image ni de contenu de réponse.
function noterErreur(ctx, erreur, tentative) {
  if (!ctx || !ctx.etape || erreur.type === 'annule') return;
  journaliser({
    etape: ctx.etape, statut: erreur.statut, type: erreur.type,
    message: erreur.detail || (erreur.type === 'incomplet' ? 'JSON invalide ou réponse tronquée' : erreur.type),
    image: ctx.image, stopReason: erreur.stopReason, duree: erreur.duree, tentative
  });
}

// signal : AbortSignal facultatif (pour annuler un lot de recherches de prix).
// ctx : { etape: 'scan'|'completion'|'prix', image } facultatif ; sert au journal. ctx.duree reçoit la durée du dernier essai.
// Une nouvelle tentative automatique (après 1,5 s) sur 429, 529, 500, 502, 503, 504, réseau ou délai. Jamais sur 400 ni 401.
export async function appeler(cle, corps, signal, ctx = {}) {
  if (!navigator.onLine) throw new ErreurScan('hors-ligne');
  const { delaiMs, pauseMs } = reglagesReseau();
  for (let essai = 1; ; essai++) {
    const debut = performance.now();
    try {
      const donnees = await tenter(cle, corps, signal, delaiMs);
      ctx.duree = performance.now() - debut;
      return donnees;
    } catch (erreur) {
      if (!(erreur instanceof ErreurScan)) throw erreur;
      erreur.duree = performance.now() - debut;
      ctx.duree = erreur.duree;
      noterErreur(ctx, erreur, essai + (ctx.essaisAvant || 0));
      if (essai === 1 && REPRENABLES.includes(erreur.type) && navigator.onLine) {
        await ATTENTE(pauseMs, signal);
        continue;
      }
      throw erreur;
    }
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

// Tous les objets {…} équilibrés d'un texte (en tenant compte des chaînes), lus en JSON.
function objetsDuTexte(texte) {
  const trouves = [];
  for (let i = 0; i < texte.length; i++) {
    if (texte[i] !== '{') continue;
    let profondeur = 0; let dansChaine = false;
    for (let j = i; j < texte.length; j++) {
      const c = texte[j];
      if (dansChaine) {
        if (c === '\\') j++;
        else if (c === '"') dansChaine = false;
      } else if (c === '"') dansChaine = true;
      else if (c === '{') profondeur++;
      else if (c === '}' && --profondeur === 0) {
        try {
          const obj = JSON.parse(texte.slice(i, j + 1));
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) trouves.push(obj);
          i = j;
        } catch { /* pas du JSON : on continue */ }
        break;
      }
    }
  }
  return trouves;
}

// Extrait l'objet JSON d'une réponse : brut, entouré de texte, ou dans une clôture ```json. Renvoie null si illisible.
// cles : si donné, l'objet doit contenir au moins une de ces clés (évite de prendre un objet interne d'une réponse tronquée).
export function extraireJson(texte, cles = null) {
  const valide = (o) => o && typeof o === 'object' && !Array.isArray(o) && (!cles || cles.some((c) => c in o));
  const clos = texte.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const sources = clos ? [clos[1], texte] : [texte];
  for (const source of sources) {
    const debut = source.indexOf('{');
    const fin = source.lastIndexOf('}');
    if (debut !== -1 && fin > debut) {
      try {
        const obj = JSON.parse(source.slice(debut, fin + 1));
        if (valide(obj)) return obj;
      } catch { /* on tente l'analyse par accolades */ }
    }
    const trouve = objetsDuTexte(source).filter(valide);
    if (trouve.length) return trouve.reduce((a, b) => (Object.keys(b).length > Object.keys(a).length ? b : a));
  }
  return null;
}

const SANS_TEXTE = "Réponds uniquement par le JSON, sans texte autour.";

// Appelle l'API et lit l'objet JSON de la réponse. Si la réponse est tronquée (stop_reason max_tokens) ou si le JSON est invalide,
// refait UNE tentative avec la consigne « uniquement le JSON » et max_tokens doublé. Sinon lève 'incomplet'.
// fabriquer(reprise) renvoie le corps de la requête (reprise = true pour la 2e tentative).
async function appelerJson(cle, fabriquer, ctx, cles) {
  let derniere = null;
  for (const reprise of [false, true]) {
    ctx.essaisAvant = reprise ? 1 : 0;
    const reponse = await appeler(cle, fabriquer(reprise), undefined, ctx);
    const tronque = reponse && reponse.stop_reason === 'max_tokens';
    const obj = tronque ? null : extraireJson(premierTexte(reponse), cles);
    if (obj) return obj;
    derniere = new ErreurScan('incomplet', 200);
    derniere.stopReason = reponse && reponse.stop_reason ? String(reponse.stop_reason) : null;
    derniere.duree = ctx.duree;
    derniere.detail = tronque ? 'réponse tronquée (max_tokens)' : 'JSON invalide';
    noterErreur(ctx, derniere, 1 + ctx.essaisAvant);
  }
  derniere.detail = '';
  throw derniere;
}

// Envoie l'image à Claude et renvoie les champs lus (objet), ou lève une ErreurScan.
// info : { largeur, hauteur, ko } de l'image envoyée (journal seulement).
export async function lireEtiquette(cle, base64, info = null) {
  const ctx = { etape: 'scan', image: info };
  const obj = await appelerJson(cle, (reprise) => ({
    model: MODELE, max_tokens: reprise ? 4096 : 2048,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
        { type: 'text', text: reprise ? `${CONSIGNE}\n${SANS_TEXTE}` : CONSIGNE }
      ]
    }]
  }), ctx, CHAMPS_LUS);
  const champs = normaliserChamps(obj);
  // JSON valide mais rien d'identifiable : c'est la seule situation « étiquette illisible ».
  if (!champs.domaine.valeur && !champs.cuvee.valeur && !champs.appellation.valeur) {
    const e = new ErreurScan('illisible', 200);
    e.duree = ctx.duree;
    noterErreur(ctx, e, 1 + (ctx.essaisAvant || 0));
    throw e;
  }
  return champs;
}

// Complète les champs manquants à partir de ceux déjà remplis (appel texte seul, sans image).
// connus : objet { domaine, cuvee, appellation, region, pays, couleur, millesime, cepages } (valeurs non vides).
// Renvoie { appellation, region, pays, couleur, cepages, temperatureService, accords, degre } sous forme { valeur, origine: 'deduit' }.
// Le degré est une valeur typique de l'appellation, pas la valeur lue. Classement, élevage et certification ne sont jamais déduits.
export async function completerChamps(cle, connus) {
  const obj = await appelerJson(cle, (reprise) => ({
    model: MODELE, max_tokens: reprise ? 2048 : 1024,
    messages: [{
      role: 'user',
      content: `Voici ce que je sais d'un vin (JSON) : ${JSON.stringify(connus)}
Déduis de tes connaissances les informations manquantes, seulement si c'est raisonnablement sûr :
"appellation", "region", "pays", "couleur" (une seule valeur parmi ${COULEURS.map((c) => `"${c}"`).join(', ')}), "cepages" (assemblage habituel de l'appellation ou du domaine),
"temperatureService" (ex. « 16–18 °C »), "accords" (2 à 4 accords mets-vins, texte court séparé par des virgules) et "degre" (degré d'alcool typique en % vol., nombre).
Ne touche jamais au domaine, à la cuvée ni au millésime.
Réponds uniquement par un objet JSON avec ces huit clés ; mets null pour ce dont tu n'es pas raisonnablement sûr.${reprise ? `\n${SANS_TEXTE}` : ''}`
    }]
  }), { etape: 'completion' }, ['appellation', 'region', 'pays', 'couleur', 'cepages', 'temperatureService', 'accords', 'degre']);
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
