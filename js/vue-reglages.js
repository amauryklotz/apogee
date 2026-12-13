// Écran « Réglages » : sauvegarde (export / import), stockage, version.
import { db, construireExport, verifierSauvegarde, importerSauvegarde } from './db.js';
import { entete, confirmer, informer, toast } from './ui.js';
import { formaterDate, dateDuJour, pluriel } from './util.js';
import { VERSION } from './version.js';

const CLE_EXPORT = 'apogee.dernierExport';
const JOURS_RAPPEL = 30;

// Vrai s'il faut rappeler à l'utilisateur d'exporter (jamais exporté, ou plus de 30 jours).
export function exportEnRetard() {
  const dernier = localStorage.getItem(CLE_EXPORT);
  if (!dernier) return true;
  return (Date.now() - new Date(dernier).getTime()) > JOURS_RAPPEL * 24 * 3600 * 1000;
}

// Texte décrivant l'état du stockage persistant.
async function etatPersistance() {
  if (!navigator.storage || !navigator.storage.persisted) return { ok: false, texte: 'Non disponible sur cet appareil' };
  const accorde = await navigator.storage.persisted();
  return accorde
    ? { ok: true, texte: 'Activé : le navigateur ne devrait pas effacer vos données.' }
    : { ok: false, texte: 'Non accordé : le navigateur peut effacer les données en cas de manque de place. Exportez régulièrement.' };
}

// Le fichier d'export est préparé à l'avance (à l'affichage de l'écran) : sur iPhone,
// navigator.share() doit être appelé tout de suite au clic, sans « await » avant.
let fichierPret = null;

async function preparerExport() {
  fichierPret = null;
  const sauvegarde = await construireExport();
  const nom = `apogee-sauvegarde-${dateDuJour()}.json`;
  fichierPret = new File([JSON.stringify(sauvegarde, null, 2)], nom, { type: 'application/json' });
}

function telecharger(fichier) {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
}

// Exporte : partage (iPhone) si possible, sinon téléchargement. Renvoie true si l'export a eu lieu.
async function exporter() {
  let fichier = fichierPret;
  if (fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try {
      // Aucun await avant cet appel : l'activation du clic est encore valide.
      await navigator.share({ files: [fichier], title: 'Sauvegarde Apogée' });
      localStorage.setItem(CLE_EXPORT, new Date().toISOString());
      return true;
    } catch (erreur) {
      if (erreur.name === 'AbortError') return false; // l'utilisateur a fermé la feuille de partage
      // autre erreur : on retombe sur le téléchargement
    }
  }
  if (!fichier) { // pas encore prêt : on le construit, puis téléchargement
    await preparerExport();
    fichier = fichierPret;
  }
  telecharger(fichier);
  localStorage.setItem(CLE_EXPORT, new Date().toISOString());
  return true;
}

// Importe un fichier choisi par l'utilisateur.
async function importer(fichier) {
  let contenu;
  try {
    contenu = JSON.parse(await fichier.text());
  } catch {
    return informer('Import impossible', "Ce fichier n'est pas un JSON valide.");
  }
  const probleme = verifierSauvegarde(contenu);
  if (probleme) return informer('Import impossible', probleme);

  const d = contenu.data;
  const ok = await confirmer({
    titre: 'Remplacer toutes les données ?',
    message: `Les données actuelles seront effacées et remplacées par la sauvegarde `
      + `(${pluriel(d.vins.length, 'vin', 'vins')}, ${pluriel(d.consommations.length, 'bouteille bue', 'bouteilles bues')}), `
      + `exportée le ${formaterDate(contenu.exportedAt) || 'date inconnue'}.`,
    libelleOk: 'Remplacer', danger: true
  });
  if (!ok) return;
  try {
    await importerSauvegarde(contenu);
  } catch (erreur) {
    return informer('Import impossible', `La restauration a échoué, vos données actuelles sont conservées. (${erreur.message})`);
  }
  toast('Sauvegarde restaurée');
}

export async function vueReglages(racine) {
  const nbVins = await db.vins.count();
  const persistance = await etatPersistance();

  racine.innerHTML = `
    ${entete({ titre: 'Réglages' })}
    <section class="page">
      <section class="carte-fiche">
        <h2 class="etiquette-or">Sauvegarde</h2>
        <p class="secondaire">Vos vins sont stockés uniquement sur cet appareil. Exportez-les régulièrement.</p>
        <p id="etat-export"></p>
        <div class="actions">
          <button type="button" class="bouton bouton-principal" id="bouton-export">Exporter mes données</button>
          <button type="button" class="bouton bouton-secondaire" id="bouton-import">Importer une sauvegarde</button>
          <input type="file" id="fichier-import" accept="application/json,.json" hidden>
        </div>
      </section>

      <section class="carte-fiche">
        <h2 class="etiquette-or">Stockage</h2>
        <p id="etat-persistance" class="${persistance.ok ? '' : 'secondaire'}">${persistance.texte}</p>
        <p class="secondaire">${pluriel(nbVins, 'vin enregistré', 'vins enregistrés')} sur cet appareil.</p>
      </section>

      <section class="carte-fiche">
        <h2 class="etiquette-or">À propos</h2>
        <p>Apogée, version ${VERSION}</p>
      </section>
    </section>`;

  const zoneEtat = racine.querySelector('#etat-export');
  function majEtatExport() {
    const dernier = localStorage.getItem(CLE_EXPORT);
    const retard = exportEnRetard();
    zoneEtat.className = retard ? 'rappel' : '';
    zoneEtat.textContent = !dernier
      ? 'Aucun export pour le moment : pensez à sauvegarder vos données.'
      : `Dernier export : ${formaterDate(dernier)}.` + (retard ? ` Cela fait plus de ${JOURS_RAPPEL} jours, pensez à exporter.` : '');
    document.dispatchEvent(new Event('apogee:export'));
  }
  majEtatExport();
  preparerExport(); // prêt avant le clic ; refait à chaque affichage (donc après un import)

  racine.querySelector('#bouton-export').addEventListener('click', async () => {
    if (await exporter()) { majEtatExport(); toast('Export terminé'); }
  });

  const champFichier = racine.querySelector('#fichier-import');
  racine.querySelector('#bouton-import').addEventListener('click', () => champFichier.click());
  champFichier.addEventListener('change', async () => {
    const fichier = champFichier.files[0];
    champFichier.value = '';
    if (fichier) {
      await importer(fichier);
      vueReglages(racine); // rafraîchit les compteurs
    }
  });
}
