// Appareil photo du bouton + : un <input type="file" capture="environment"> global, ouvert de façon SYNCHRONE
// depuis le geste de l'utilisateur (iOS exige une activation directe : aucun await ni navigation avant le click()).
//
// Photo prise  → écran d'ajout + scan.
// Annulation   → écran d'ajout normal (événement « cancel », sinon repli : retour de focus / visibilité sans « change » après ~1 s).
// Une photo qui arrive en retard est quand même traitée : l'annulation ne la perd jamais.

const DELAI_REPLI_MS = 1000; // attente après le retour sur l'app avant de conclure à une annulation
const GARDE_MS = 300; // les événements de focus juste après le click() ne comptent pas

// Ce que l'écran d'ajout doit faire à son ouverture (lu une seule fois).
const intention = { photo: null, annule: false, manuel: false };

let ecouteur = null; // { zone, fn } : l'écran d'ajout affiché, qui reçoit directement les photos
let inputCamera = null;
let attente = null; // { debut, minuteur, retour } pendant que la caméra est ouverte

export const consommerIntention = () => {
  const i = { ...intention };
  intention.photo = null; intention.annule = false; intention.manuel = false;
  return i;
};

// L'écran d'ajout s'inscrit pour recevoir les photos prises pendant qu'il est affiché.
export function surPhoto(zone, fn) { ecouteur = { zone, fn }; }

// Le + sans clé API : l'écran d'ajout s'ouvre directement sur le formulaire manuel.
export function demanderFormulaireManuel() { intention.manuel = true; }

function ecouteurActif() {
  return ecouteur && document.body.contains(ecouteur.zone) && location.hash === '#/ajouter' ? ecouteur : null;
}

function arreterSurveillance() {
  if (!attente) return;
  clearTimeout(attente.minuteur);
  window.removeEventListener('focus', attente.retour);
  window.removeEventListener('pageshow', attente.retour);
  document.removeEventListener('visibilitychange', attente.retour);
  attente = null;
}

function recevoirPhoto(fichier) {
  arreterSurveillance();
  const actif = ecouteurActif();
  if (actif) { actif.fn(fichier); return; }
  intention.photo = fichier;
  intention.annule = false;
  location.hash = '#/ajouter';
}

function annulation() {
  arreterSurveillance();
  const actif = ecouteurActif();
  if (actif) return; // déjà sur l'écran d'ajout : rien à faire
  intention.annule = true;
  location.hash = '#/ajouter';
}

function verifierApresRetour() {
  if (!attente) return;
  // La photo est peut-être déjà là, juste avant son événement « change ».
  if (inputCamera.files && inputCamera.files.length) { traiterFichier(); return; }
  annulation();
}

function traiterFichier() {
  const fichier = inputCamera.files[0];
  inputCamera.value = '';
  if (fichier) recevoirPhoto(fichier);
}

function creerInput() {
  inputCamera = document.createElement('input');
  inputCamera.type = 'file';
  inputCamera.accept = 'image/*';
  inputCamera.setAttribute('capture', 'environment');
  inputCamera.id = 'fichier-camera';
  inputCamera.hidden = true;
  inputCamera.setAttribute('aria-hidden', 'true');
  inputCamera.tabIndex = -1;
  inputCamera.addEventListener('change', traiterFichier);
  inputCamera.addEventListener('cancel', () => { if (attente) annulation(); });
  document.body.append(inputCamera);
}

// Crée l'input dès le démarrage (il doit déjà exister quand le toucher arrive).
export function preparerCamera() { if (!inputCamera) creerInput(); }

// Ouvre la caméra arrière. À appeler directement dans le gestionnaire d'un toucher, sans await avant.
export function ouvrirCamera() {
  if (!inputCamera || !document.body.contains(inputCamera)) creerInput();
  arreterSurveillance();
  inputCamera.value = '';
  const debut = Date.now();
  const retour = () => {
    if (Date.now() - debut < GARDE_MS) return;
    if (document.visibilityState === 'hidden') return;
    clearTimeout(attente && attente.minuteur);
    if (attente) attente.minuteur = setTimeout(verifierApresRetour, DELAI_REPLI_MS);
  };
  attente = { debut, minuteur: null, retour };
  window.addEventListener('focus', retour);
  window.addEventListener('pageshow', retour);
  document.addEventListener('visibilitychange', retour);
  inputCamera.click(); // synchrone
}
