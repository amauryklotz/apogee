// Écran « Réglages » : sauvegarde (export / import), stockage, version.
import { db, construireExport } from './db.js';
import { entete, confirmer, toast } from './ui.js';
import { formaterDate, dateDuJour, pluriel, esc } from './util.js';
import { CONSERVATION } from './garde.js';
import { lireConservation, ecrireConservation, lireCleApi, ecrireCleApi, effacerCleApi } from './prefs.js';
import { lancerCompletion, vinsACompleter } from './completion.js';
import { testerCle, messageErreur, ErreurScan } from './scan.js';
import { listerRangements, totalPlaces, deplacerRangement, nbClayettes, aBase, TYPES_RANGEMENT } from './rangements.js';
import { VERSION } from './version.js';
import { importerFichier } from './restauration.js';
import { chiffrerCle, MOT_DE_PASSE_MIN } from './chiffrement.js';
import { lireJournal, viderJournal, texteJournal, ligneJournal } from './journal.js';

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

// Le fichier d'export (sans clé API) est préparé à l'avance (à l'affichage de l'écran) : sur iPhone,
// navigator.share() doit être appelé tout de suite au clic, sans « await » avant.
// Avec la clé API chiffrée, le chiffrement est asynchrone : on chiffre d'abord, puis un second bouton
// « Partager la sauvegarde » lance le partage depuis un nouveau geste de l'utilisateur.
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
async function exporter(fichierChiffre = null) {
  let fichier = fichierChiffre || fichierPret;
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

export async function vueReglages(racine, options = {}) {
  const nbVins = await db.vins.count();
  const persistance = await etatPersistance();
  const rangements = await listerRangements();
  const nomType = Object.fromEntries(TYPES_RANGEMENT);
  if (options.rafraichir && location.hash !== '#/reglages') return; // l'utilisateur est déjà parti : ne pas écraser l'écran suivant

  racine.innerHTML = `
    ${entete({ titre: 'Réglages' })}
    <section class="page">
      <section class="carte-fiche" id="section-ma-cave">
        <h2 class="etiquette-or">Ma cave</h2>
        <div id="section-rangements">
        <h3 class="sous-titre">Mes rangements</h3>
        <p class="secondaire">Décrivez vos armoires et casiers pour placer vos bouteilles sur le plan de la cave.</p>
        ${rangements.length ? `<ul class="rangements">${rangements.map((r, i) => `<li data-id="${r.id}">
          <a class="rangement-lien" href="#/rangement/${r.id}"><strong>${esc(r.nom)}</strong>
            <span class="secondaire">${esc(nomType[r.type] || 'Autre')} · ${nbClayettes(r)} étagères${aBase(r) ? ' + base' : ''} · ${totalPlaces(r)} places</span></a>
          <span class="rangement-ordre">
            <button type="button" class="bouton-rond" data-sens="-1" aria-label="Monter ${esc(r.nom)}" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="bouton-rond" data-sens="1" aria-label="Descendre ${esc(r.nom)}" ${i === rangements.length - 1 ? 'disabled' : ''}>↓</button>
          </span></li>`).join('')}</ul>` : ''}
        <a class="bouton bouton-secondaire" href="#/rangement/nouveau">Ajouter un rangement</a>
        </div>

        <div id="section-conservation">
        <h3 class="sous-titre">Conservation</h3>
        <div class="choix" role="radiogroup" aria-label="Conditions de conservation">
          ${CONSERVATION.map((c) => `<label class="choix-ligne">
            <input type="radio" name="conservation" value="${esc(c.id)}" ${c.id === lireConservation() ? 'checked' : ''}>
            <span>${esc(c.libelle)}</span></label>`).join('')}
        </div>
        <p class="secondaire">Plus la cave est chaude, plus le vin vieillit vite : les durées de l'estimation sont raccourcies (−15 % au cellier, −30 % en pièce à vivre). Les fenêtres sourcées ne changent pas.</p>
        </div>
      </section>

      <section class="carte-fiche" id="section-scan">
        <h2 class="etiquette-or">Complétion des fiches</h2>
        <p class="secondaire">Cépages, région, pays et couleur manquants peuvent être déduits (marqués « déduit »), fiche par fiche avec « Actualiser » sur la fiche d'un vin, ou en lot ci-dessous. Chaque complétion est un petit appel facturé sur votre compte.</p>
        <button type="button" class="bouton bouton-secondaire" id="completer-maintenant">Compléter maintenant les fiches incomplètes</button>
        <p id="resultat-completion" role="status" class="secondaire"></p>
      </section>

      <section class="carte-fiche" id="section-technique">
        <h2 class="etiquette-or">Technique</h2>

        <div class="technique-bloc" id="section-cle">
          <h3 class="sous-titre">Clé API</h3>
          <label class="champ"><span>Clé API Claude</span>
            <input type="password" id="cle-api" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…"></label>
          <p id="etat-cle" class="secondaire"></p>
          <div class="actions">
            <button type="button" class="bouton bouton-principal" id="cle-enregistrer">Enregistrer</button>
            <button type="button" class="bouton bouton-secondaire" id="cle-tester">Tester la clé</button>
            <button type="button" class="bouton bouton-danger-discret" id="cle-effacer">Effacer</button>
          </div>
          <p id="resultat-cle" role="status"></p>
          <p class="secondaire">La clé reste sur cet iPhone. Les photos d'étiquette sont envoyées à Anthropic pour être lues. Chaque scan est facturé sur votre compte.</p>
        </div>

        <div class="technique-bloc" id="section-journal">
          <details class="repliable" id="journal-details"><summary>Journal des erreurs de scan</summary>
            <div id="journal-contenu"></div>
            <div class="journal-actions">
              <button type="button" class="bouton bouton-secondaire" id="journal-copier">Copier le journal</button>
              <button type="button" class="bouton bouton-danger-discret" id="journal-vider">Vider</button>
            </div>
            <p class="secondaire">Les 30 dernières erreurs, sans clé API ni photo. Utile pour comprendre un échec : copiez-le et envoyez-le.</p>
          </details>
        </div>

        <div class="technique-bloc" id="section-sauvegarde">
          <h3 class="sous-titre">Sauvegarde</h3>
          <p class="secondaire">Vos vins sont stockés uniquement sur cet appareil. Exportez-les régulièrement.</p>
          <p class="aide-sauvegarde"><strong>Avant de supprimer l'app de l'écran d'accueil, exportez une sauvegarde : la suppression efface les données de l'app.</strong></p>
          <p class="secondaire">Conseil : dans la feuille de partage, choisissez « Enregistrer dans Fichiers » puis iCloud Drive, pour retrouver la sauvegarde même si vous changez ou réinitialisez l'iPhone.</p>
          <p id="etat-export"></p>
          <label class="choix-ligne" id="ligne-inclure-cle"><input type="checkbox" id="inclure-cle"><span>Inclure ma clé API (protégée par un mot de passe)</span></label>
          <div id="bloc-mdp-export" hidden>
            <label class="champ"><span>Mot de passe (8 caractères minimum)</span>
              <input type="password" id="mdp-export" autocomplete="new-password" autocapitalize="off" spellcheck="false"></label>
            <label class="champ"><span>Confirmer le mot de passe</span>
              <input type="password" id="mdp-export2" autocomplete="new-password" autocapitalize="off" spellcheck="false"></label>
            <p class="secondaire">Ce mot de passe n'est pas enregistré : sans lui, la clé de la sauvegarde ne peut pas être récupérée (vous pourrez toujours en créer une nouvelle).</p>
            <p id="erreur-mdp-export" class="erreur" role="alert"></p>
          </div>
          <div class="actions">
            <button type="button" class="bouton bouton-principal" id="bouton-export">Exporter mes données</button>
            <button type="button" class="bouton bouton-principal" id="bouton-partager" hidden>Partager la sauvegarde</button>
            <button type="button" class="bouton bouton-secondaire" id="bouton-import">Importer une sauvegarde</button>
            <input type="file" id="fichier-import" accept="application/json,.json" hidden>
          </div>
        </div>

        <div class="technique-bloc" id="section-stockage">
          <h3 class="sous-titre">Stockage</h3>
          <p id="etat-persistance" class="${persistance.ok ? '' : 'secondaire'}">${persistance.texte}</p>
          <p class="secondaire">${pluriel(nbVins, 'vin enregistré', 'vins enregistrés')} sur cet appareil.</p>
        </div>

        <div class="technique-bloc" id="section-version">
          <h3 class="sous-titre">Version de l'app</h3>
          <p>Apogée, version ${VERSION}</p>
        </div>
      </section>
    </section>`;

  if (options.versCle) { setTimeout(() => { const c = racine.querySelector('#section-cle'); if (c) c.scrollIntoView({ block: 'start' }); }, 50); } // après le retour en haut de page du routeur ; lien « Aucune clé API enregistrée »

  /* Journal des erreurs de scan */
  const zoneJournal = racine.querySelector('#journal-contenu');
  const dessinerJournal = () => {
    const liste = lireJournal().slice().reverse();
    zoneJournal.innerHTML = liste.length
      ? `<ul class="journal-liste">${liste.map((e) => `<li><span class="journal-type">${esc(e.etape)} · ${esc(e.type)}</span><br>${esc(ligneJournal(e))}</li>`).join('')}</ul>`
      : '<p class="secondaire">Aucune erreur enregistrée.</p>';
  };
  dessinerJournal();
  racine.querySelector('#journal-copier').addEventListener('click', async () => {
    const texte = texteJournal();
    try {
      await navigator.clipboard.writeText(texte);
    } catch {
      const zone = document.createElement('textarea'); // repli : copie par sélection
      zone.value = texte; zone.style.position = 'fixed'; zone.style.opacity = '0';
      document.body.append(zone); zone.select();
      try { document.execCommand('copy'); } catch { /* rien de plus à tenter */ }
      zone.remove();
    }
    toast('Journal copié');
  });
  racine.querySelector('#journal-vider').addEventListener('click', () => { viderJournal(); dessinerJournal(); toast('Journal vidé'); });

  /* Ordre des rangements */
  racine.querySelectorAll('[data-sens]').forEach((b) => b.addEventListener('click', async () => {
    await deplacerRangement(Number(b.closest('li').dataset.id), Number(b.dataset.sens));
    vueReglages(racine);
  }));

  /* Conservation */
  racine.querySelectorAll('[name=conservation]').forEach((r) => r.addEventListener('change', () => {
    ecrireConservation(r.value);
    toast('Conservation enregistrée');
    preparerExport(); // l'export contient ce réglage
  }));

  /* Clé API */
  const champCle = racine.querySelector('#cle-api');
  const zoneCle = racine.querySelector('#etat-cle');
  const zoneResultat = racine.querySelector('#resultat-cle');
  const majEtatCle = () => {
    zoneCle.textContent = lireCleApi() ? 'Une clé est enregistrée sur cet appareil.' : 'Aucune clé enregistrée.';
  };
  majEtatCle();

  racine.querySelector('#completer-maintenant').addEventListener('click', async () => {
    const sortie = racine.querySelector('#resultat-completion');
    sortie.textContent = '';
    if (!lireCleApi()) {
      sortie.innerHTML = 'Enregistrez d\u2019abord une clé API dans la section <button type="button" class="lien-inline" id="aller-cle">Technique</button>.';
      sortie.querySelector('#aller-cle').addEventListener('click', () => racine.querySelector('#section-cle').scrollIntoView({ block: 'start' }));
      return;
    }
    const vins = await vinsACompleter();
    if (!vins.length) { sortie.textContent = 'Aucune fiche incomplète à compléter.'; return; }
    const oui = await confirmer({
      titre: 'Compléter les fiches ?',
      message: `${vins.length} ${vins.length > 1 ? 'vins' : 'vin'} à compléter : un appel facturé sur votre compte par vin.`,
      libelleOk: 'Compléter'
    });
    if (!oui) return;
    const r = await lancerCompletion({ limite: null, force: true });
    if (document.contains(sortie)) sortie.textContent = r.erreur ? messageErreur(r.erreur) : (r.completes ? '' : (r.traites ? 'Aucune information fiable trouvée.' : 'Aucune fiche traitée.'));
  });
  racine.querySelector('#cle-enregistrer').addEventListener('click', () => {
    zoneResultat.textContent = '';
    const cle = champCle.value.trim();
    if (!cle) { zoneResultat.className = 'erreur'; zoneResultat.textContent = 'Collez votre clé API avant d\'enregistrer.'; return; }
    ecrireCleApi(cle);
    champCle.value = '';
    majEtatCle();
    zoneResultat.className = '';
    toast('Clé enregistrée');
  });

  racine.querySelector('#cle-effacer').addEventListener('click', () => {
    effacerCleApi();
    champCle.value = '';
    zoneResultat.textContent = '';
    majEtatCle();
    toast('Clé effacée');
  });

  const boutonTest = racine.querySelector('#cle-tester');
  boutonTest.addEventListener('click', async () => {
    const cle = champCle.value.trim() || lireCleApi();
    if (!cle) { zoneResultat.className = 'erreur'; zoneResultat.textContent = 'Aucune clé à tester.'; return; }
    boutonTest.disabled = true;
    zoneResultat.className = 'secondaire';
    zoneResultat.textContent = 'Test en cours…';
    try {
      await testerCle(cle);
      zoneResultat.className = 'succes';
      zoneResultat.textContent = 'Clé valide';
    } catch (erreur) {
      zoneResultat.className = 'erreur';
      zoneResultat.textContent = messageErreur(erreur instanceof ErreurScan ? erreur : new ErreurScan('autre'));
    } finally {
      boutonTest.disabled = false;
    }
  });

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

  const caseCle = racine.querySelector('#inclure-cle');
  const blocMdp = racine.querySelector('#bloc-mdp-export');
  const champMdp = racine.querySelector('#mdp-export');
  const champMdp2 = racine.querySelector('#mdp-export2');
  const erreurMdp = racine.querySelector('#erreur-mdp-export');
  const boutonExport = racine.querySelector('#bouton-export');
  const boutonPartager = racine.querySelector('#bouton-partager');
  let fichierChiffre = null;
  const abandonnerChiffre = () => { fichierChiffre = null; boutonPartager.hidden = true; boutonExport.hidden = false; };
  const viderMdp = () => { champMdp.value = ''; champMdp2.value = ''; };
  if (!lireCleApi()) {
    caseCle.disabled = true;
    racine.querySelector('#ligne-inclure-cle span').textContent = 'Inclure ma clé API (protégée par un mot de passe) : aucune clé enregistrée';
  }
  [champMdp, champMdp2].forEach((c) => c.addEventListener('input', () => { erreurMdp.textContent = ''; }));
  caseCle.addEventListener('change', () => {
    blocMdp.hidden = !caseCle.checked;
    erreurMdp.textContent = '';
    viderMdp();
    abandonnerChiffre();
  });

  boutonExport.addEventListener('click', async () => {
    if (!caseCle.checked) {
      if (await exporter()) { majEtatExport(); toast('Export terminé'); }
      return;
    }
    erreurMdp.textContent = '';
    const cle = lireCleApi();
    if (!cle) { erreurMdp.textContent = 'Aucune clé API enregistrée à inclure.'; return; }
    if (champMdp.value.length < MOT_DE_PASSE_MIN) { erreurMdp.textContent = `Le mot de passe doit faire au moins ${MOT_DE_PASSE_MIN} caractères.`; return; }
    if (champMdp.value !== champMdp2.value) { erreurMdp.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
    boutonExport.disabled = true;
    try {
      const bloc = await chiffrerCle(cle, champMdp.value);
      const sauvegarde = await construireExport({ cleApiChiffree: bloc });
      fichierChiffre = new File([JSON.stringify(sauvegarde, null, 2)], `apogee-sauvegarde-${dateDuJour()}.json`, { type: 'application/json' });
      viderMdp();
      boutonExport.hidden = true;
      boutonPartager.hidden = false; // le partage partira de ce nouveau toucher
    } catch {
      erreurMdp.textContent = 'Le chiffrement a échoué sur cet appareil.';
    } finally {
      boutonExport.disabled = false;
    }
  });
  boutonPartager.addEventListener('click', async () => {
    const fichier = fichierChiffre;
    if (!fichier) return;
    if (await exporter(fichier)) { abandonnerChiffre(); majEtatExport(); toast('Export terminé'); }
  });

  const champFichier = racine.querySelector('#fichier-import');
  racine.querySelector('#bouton-import').addEventListener('click', () => champFichier.click());
  champFichier.addEventListener('change', async () => {
    const fichier = champFichier.files[0];
    champFichier.value = '';
    if (fichier) {
      await importerFichier(fichier);
      // Rafraîchit les compteurs, sauf si on a déjà changé d'écran pendant l'import.
      if (location.hash === '#/reglages') vueReglages(racine, { rafraichir: true });
    }
  });
}
