// Prix du marché : recherche web par l'API Claude (outil web_search). La clé n'est jamais journalisée.
import { appeler, ErreurScan, MODELE } from './scan.js';
import { dateDuJour } from './util.js';

const TYPES_PRIX = ['caviste', 'enchere', 'agregateur', 'autre'];

function outilRecherche(avecCallers) {
  const outil = {
    type: 'web_search_20250305', name: 'web_search', max_uses: 3,
    user_location: { type: 'approximate', country: 'FR', timezone: 'Europe/Paris' }
  };
  if (avecCallers) outil.allowed_callers = ['direct'];
  return outil;
}

// Texte de la demande, en français.
export function consignePrix(vin) {
  const millesime = vin.millesime ? String(vin.millesime) : 'non millésimé';
  const description = [
    `Domaine : ${vin.domaine || 'inconnu'}`, `Cuvée : ${vin.cuvee || 'aucune'}`,
    `Appellation : ${vin.appellation || 'inconnue'}`, `Millésime : ${millesime}`, `Couleur : ${vin.couleur || 'inconnue'}`
  ].join('\n');
  return `Je veux connaître le prix actuel d'une bouteille de 75 cl du vin suivant.
${description}

Cherche le prix de ce vin et de ce millésime exact, en France sinon en Europe, auprès de sources fiables : cavistes en ligne, agrégateurs de prix, cotes d'enchères. N'invente rien.
Ta dernière réponse doit être uniquement un objet JSON, sans autre texte, de la forme :
{"prix": nombre, "min": nombre ou null, "max": nombre ou null, "devise": "EUR", "source": "nom du site", "lien": "https://…", "type": "caviste" | "enchere" | "agregateur" | "autre", "remarques": "texte court ou null"}
Mets "prix" à null si tu ne trouves rien de fiable pour ce millésime.`;
}

// Tous les objets {…} d'un texte (analyse des accolades, en tenant compte des chaînes), lus en JSON.
export function objetsJson(texte) {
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

const texteDes = (contenu) => (Array.isArray(contenu) ? contenu : [])
  .filter((b) => b.type === 'text').map((b) => String(b.text || '')).join('');

const nombre = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const lienSur = (t) => {
  try { const u = new URL(t); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
};

// Transforme la réponse de l'API en prixMarche. Lève 'illisible' ou 'prix-introuvable'.
export function lirePrixMarche(textes) {
  const objets = objetsJson(textes);
  const obj = objets[objets.length - 1];
  if (!obj) throw new ErreurScan('illisible');
  const valeur = nombre(obj.prix);
  if (valeur === null) throw new ErreurScan('prix-introuvable');
  return {
    valeur, min: nombre(obj.min), max: nombre(obj.max),
    devise: typeof obj.devise === 'string' && obj.devise ? obj.devise : 'EUR',
    source: typeof obj.source === 'string' ? obj.source : '',
    lien: typeof obj.lien === 'string' ? lienSur(obj.lien) : '',
    type: TYPES_PRIX.includes(obj.type) ? obj.type : 'autre',
    date: dateDuJour(),
    remarques: typeof obj.remarques === 'string' ? obj.remarques : ''
  };
}

// Envoie la requête (avec une reprise si l'API demande de continuer, et un essai sans allowed_callers).
async function demander(cle, messages, signal) {
  const corps = (avecCallers) => ({ model: MODELE, max_tokens: 1500, tools: [outilRecherche(avecCallers)], messages });
  try {
    return await appeler(cle, corps(true), signal, { etape: 'prix' });
  } catch (erreur) {
    if (erreur.type === 'http' && erreur.statut === 400) {
      if (/allowed_callers/i.test(erreur.detail)) return appeler(cle, corps(false), signal, { etape: 'prix' });
      if (/web.?search/i.test(erreur.detail) && /(disabl|not enabled|not allowed|enable)/i.test(erreur.detail)) {
        throw new ErreurScan('recherche-web', 400);
      }
    }
    throw erreur;
  }
}

// Cherche le prix du marché d'un vin. Renvoie un prixMarche, ou lève une ErreurScan.
export async function estimerPrix(cle, vin, signal) {
  const message = { role: 'user', content: consignePrix(vin) };
  let reponse = await demander(cle, [message], signal);
  let textes = texteDes(reponse.content);
  if (reponse.stop_reason === 'pause_turn') {
    // La recherche n'est pas finie : on renvoie une fois le tour pour qu'elle continue.
    reponse = await demander(cle, [message, { role: 'assistant', content: reponse.content }], signal);
    textes += '\n' + texteDes(reponse.content);
  }
  return lirePrixMarche(textes);
}
