// Import d'une sauvegarde, partagé par Réglages et par les écrans vides (restauration après réinstallation).
import { verifierSauvegarde, importerSauvegarde } from './db.js';
import { confirmer, informer, feuille, toast } from './ui.js';
import { formaterDate, pluriel } from './util.js';
import { cleApiValide, dechiffrerCle } from './chiffrement.js';
import { ecrireCleApi } from './prefs.js';

// Demande le mot de passe de la clé. Renvoie la clé en clair, 'ignorer', ou null (feuille fermée : on annule tout).
async function demanderCle(bloc) {
  let erreur = '';
  for (;;) {
    const corps = document.createElement('div');
    corps.innerHTML = `<label class="champ"><span>Mot de passe de la sauvegarde</span>
      <input type="password" id="mdp-import" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
    const champ = corps.querySelector('input');
    const choix = await feuille({
      titre: 'Restaurer aussi la clé API',
      message: 'Cette sauvegarde contient votre clé API, protégée par un mot de passe. Saisissez-le pour la restaurer, ou ignorez-la : le reste sera importé sans la clé.',
      erreur, corps,
      boutons: [
        { id: 'restaurer', libelle: 'Restaurer aussi la clé API', style: 'principal' },
        { id: 'ignorer', libelle: 'Ignorer', style: 'secondaire' }
      ]
    });
    if (choix === 'ignorer') return 'ignorer';
    if (choix !== 'restaurer') return null;
    const motDePasse = champ.value;
    champ.value = '';
    const cle = motDePasse ? await dechiffrerCle(bloc, motDePasse) : null;
    if (cle) return cle;
    erreur = 'Mot de passe incorrect';
  }
}

// Importe un fichier choisi par l'utilisateur. Renvoie true si les données ont été remplacées.
export async function importerFichier(fichier) {
  let contenu;
  try {
    contenu = JSON.parse(await fichier.text());
  } catch {
    await informer('Import impossible', "Ce fichier n'est pas un JSON valide.");
    return false;
  }
  const probleme = verifierSauvegarde(contenu);
  if (probleme) { await informer('Import impossible', probleme); return false; }

  const d = contenu.data;
  const ok = await confirmer({
    titre: 'Remplacer toutes les données ?',
    message: `Les données actuelles seront effacées et remplacées par la sauvegarde `
      + `(${pluriel(d.vins.length, 'vin', 'vins')}, ${pluriel(d.consommations.length, 'bouteille bue', 'bouteilles bues')}), `
      + `exportée le ${formaterDate(contenu.exportedAt) || 'date inconnue'}.`,
    libelleOk: 'Remplacer', danger: true
  });
  if (!ok) return false;

  let cleRestauree = null;
  if (contenu.cleApi !== undefined) {
    if (cleApiValide(contenu.cleApi)) {
      const reponse = await demanderCle(contenu.cleApi);
      if (reponse === null) return false;
      if (reponse !== 'ignorer') cleRestauree = reponse;
    } else {
      await informer('Clé API ignorée', 'La clé API de cette sauvegarde est illisible : le reste est importé sans elle.');
    }
  }
  try {
    await importerSauvegarde(contenu);
  } catch (erreur) {
    await informer('Import impossible', `La restauration a échoué, vos données actuelles sont conservées. (${erreur.message})`);
    return false;
  }
  if (cleRestauree) ecrireCleApi(cleRestauree);
  toast(cleRestauree ? 'Sauvegarde et clé API restaurées' : 'Sauvegarde restaurée');
  return true;
}

// Ouvre le sélecteur de fichier puis importe. À appeler directement dans un geste de l'utilisateur
// (sur iPhone, le click() du champ fichier doit partir du toucher, sans await avant).
export function choisirEtImporter(apres) {
  const champ = document.createElement('input');
  champ.type = 'file'; champ.accept = 'application/json,.json'; champ.hidden = true;
  document.body.append(champ);
  champ.addEventListener('change', async () => {
    const fichier = champ.files[0];
    champ.remove();
    if (fichier && await importerFichier(fichier) && apres) apres();
  });
  champ.addEventListener('cancel', () => champ.remove());
  champ.click();
}

// Bouton « Restaurer une sauvegarde » des écrans vides ; rafraîchit l'écran courant après l'import.
export const boutonRestaurer = () => '<button type="button" class="bouton bouton-secondaire" data-action="restaurer-sauvegarde">Restaurer une sauvegarde</button>';
export function brancherRestaurer(zone) {
  zone.querySelectorAll('[data-action="restaurer-sauvegarde"]').forEach((b) => b.addEventListener('click', () => {
    choisirEtImporter(() => window.dispatchEvent(new Event('hashchange')));
  }));
}
