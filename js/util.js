// Petites fonctions utilitaires partagées.

// Protège un texte avant de l'insérer dans du HTML.
export function esc(texte) {
  return String(texte ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Transforme un texte HTML en élément DOM.
export function html(code) {
  const modele = document.createElement('template');
  modele.innerHTML = code.trim();
  return modele.content.firstElementChild;
}

// Minuscules sans accents : sert à la recherche.
export function normaliser(texte) {
  return String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Date lisible : « 13 décembre 2026 ».
export function formaterDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Date du jour au format AAAA-MM-JJ (heure locale).
export function dateDuJour() {
  const d = new Date();
  const deuxChiffres = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
}

// Les couleurs de vin et leur pastille.
export const COULEURS = ['Rouge', 'Blanc', 'Rosé', 'Effervescent', 'Moelleux / liquoreux', 'Autre'];

export const PASTILLES = {
  'Rouge': '#6B1A2B',
  'Blanc': '#E9DFC6',
  'Rosé': '#E8B4B0',
  'Effervescent': '#D9C98A',
  'Moelleux / liquoreux': '#C98F2E',
  'Autre': '#6E6466'
};

// Petite pastille ronde de la couleur du vin.
export function pastille(couleur) {
  const fond = PASTILLES[couleur] || PASTILLES.Autre;
  const bordure = couleur === 'Blanc' ? ' pastille-bordee' : '';
  return `<span class="pastille${bordure}" style="background:${fond}" role="img" aria-label="${esc(couleur || 'Autre')}"></span>`;
}

// « 3 bouteilles », « 1 bouteille ».
export function pluriel(n, singulier, plurielTexte) {
  return `${n} ${n > 1 ? plurielTexte : singulier}`;
}

// Texte « appellation · millésime » d'un vin.
export function appellationMillesime(vin) {
  const millesime = vin.millesime ? String(vin.millesime) : 'Non millésimé';
  return [vin.appellation, millesime].filter(Boolean).join(' · ');
}

// Nombre en français : 13.5 -> « 13,5 ».
const nombreFr = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

// Lit un nombre décimal saisi ou renvoyé par l'IA (« 13,5 », « 13.5 % vol. »). Renvoie un nombre ou null.
export function lireNombre(texte) {
  if (typeof texte === 'number') return Number.isFinite(texte) ? texte : null;
  const m = String(texte ?? '').replace(/\s/g, '').match(/\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : null;
}

// Degré d'alcool : 13.5 -> « 13,5 % vol. ». Vide si la valeur n'est pas un nombre.
export function formaterDegre(degre) {
  return typeof degre === 'number' && Number.isFinite(degre) ? `${nombreFr(degre)} % vol.` : '';
}

// Contenance en cl : 75 -> « 75 cl », 150 -> « Magnum 150 cl », 37.5 -> « Demi 37,5 cl ».
export const NOMS_CONTENANCE = { 37.5: 'Demi', 150: 'Magnum', 300: 'Double magnum', 600: 'Impériale' };
export function formaterContenance(cl) {
  if (typeof cl !== 'number' || !Number.isFinite(cl) || cl <= 0) return '';
  const nom = NOMS_CONTENANCE[cl];
  return `${nom ? `${nom} ` : ''}${nombreFr(cl)} cl`;
}

// Pastille de statut (« À son apogée », etc.). La classe porte la couleur : statut-jeunesse, statut-apogee…
export function pastilleStatut(phase, libelle) {
  return `<span class="statut statut-${phase}">${esc(libelle)}</span>`;
}

// Photos (Blob) affichées via des adresses temporaires, libérées à chaque changement d'écran.
let adressesPhotos = [];
export function adressePhoto(blob) {
  const url = URL.createObjectURL(blob);
  adressesPhotos.push(url);
  return url;
}
export function libererPhotos() {
  adressesPhotos.forEach((u) => URL.revokeObjectURL(u));
  adressesPhotos = [];
}

// Prix saisi par l'utilisateur : « 12,5 » ou « 12.50 ». Renvoie { valeur } (null si vide) ou { erreur }.
export function lirePrix(texte) {
  const t = String(texte ?? '').trim().replace(/\s/g, '').replace('€', '').replace(',', '.');
  if (t === '') return { valeur: null };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { erreur: 'Le prix doit être un nombre positif, par exemple 12,50.' };
  return { valeur: Number(t) };
}

// Montant en euros au format français : « 1 234,50 € ».
export function formaterEuros(montant, devise = 'EUR') {
  try {
    const entier = Number.isInteger(montant);
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency', currency: devise, minimumFractionDigits: entier ? 0 : 2, maximumFractionDigits: 2
    }).format(montant);
  } catch {
    return `${montant} ${devise}`;
  }
}

// Couleurs des statuts (comme les pastilles de statut), pour le plan de cave.
export const COULEURS_STATUT = {
  jeunesse: { fond: '#FFFFFF', bordure: '#6B1A2B' },
  maturite: { fond: '#F1E4E2', bordure: '#D9C2BF' },
  apogee: { fond: '#C9A66B', bordure: '#A8854A' },
  declin: { fond: '#6B1A2B', bordure: '#6B1A2B' },
  passe: { fond: '#EDE8E7', bordure: '#C9BFBE' }
};
