// Écran « Ajouter un vin » (saisie manuelle) et « Modifier » (même formulaire, prérempli).
import { db, ajouterVin, modifierVin } from './db.js';
import { esc, html, adressePhoto, lirePrix, lireNombre, COULEURS } from './util.js';
import { entete, selecteurQuantite, toast } from './ui.js';
import { retourOrigine } from './nav.js';
import { lireCleApi } from './prefs.js';
import { preparerImage, lireEtiquette, completerChamps, messageErreur, ErreurScan } from './scan.js';
import { ouvrirCamera, consommerIntention, surPhoto } from './camera.js';

const ICONE_APPAREIL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>`;

// Écrit une valeur dans un champ et le marque visuellement :
// 'etiquette' = lu sur l'étiquette (or), 'deduit' = déduit, à vérifier (gris ardoise, bordure pointillée).
// Un champ marqué perd son marqueur dès que l'utilisateur le modifie.
function marquer(form, nom, origine) {
  const champ = form.elements[nom];
  const etiquette = champ.closest('.champ');
  const classe = origine === 'deduit' ? 'champ-deduit' : 'champ-scan';
  etiquette.classList.remove('champ-scan', 'champ-deduit');
  etiquette.classList.add(classe);
  const evenement = champ.tagName === 'SELECT' ? 'change' : 'input';
  champ.addEventListener(evenement, () => etiquette.classList.remove(classe), { once: true });
}

function remplirChamp(form, nom, valeur, origine = 'etiquette') {
  if (valeur === null || valeur === undefined || String(valeur).trim() === '') return false;
  form.elements[nom].value = String(valeur).trim();
  marquer(form, nom, origine);
  return true;
}

const CONTENANCES = [37.5, 50, 75, 150, 300];
const texteCl = (n) => String(n).replace('.', ',');

// Contenance : une valeur de la liste, ou « Autre » avec le champ libre. null = ne rien changer.
function mettreContenance(form, cl, origine = 'etiquette') {
  if (cl === null || cl === undefined) return;
  if (CONTENANCES.includes(cl)) form.elements.contenance.value = String(cl);
  else { form.elements.contenance.value = 'autre'; form.elements.contenanceAutre.value = texteCl(cl); }
  form.elements.contenanceAutre.closest('.champ').hidden = form.elements.contenance.value !== 'autre';
  marquer(form, 'contenance', origine);
}

// Reporte le résultat du scan dans le formulaire. Renvoie true si au moins un champ est déduit.
// lu : { champ: { valeur, origine } } (voir normaliserChamps dans scan.js).
function prerempli(form, lu) {
  const texte = (nom) => (typeof lu[nom].valeur === 'string' ? lu[nom].valeur : '');
  let deduit = false;
  const mettre = (nom, valeur) => {
    if (remplirChamp(form, nom, valeur, lu[nom] ? lu[nom].origine : 'etiquette') && lu[nom] && lu[nom].origine === 'deduit') deduit = true;
  };
  mettre('domaine', texte('domaine'));
  mettre('cuvee', texte('cuvee'));
  mettre('appellation', texte('appellation'));
  mettre('region', texte('region'));
  mettre('pays', texte('pays'));
  if (COULEURS.includes(lu.couleur.valeur)) {
    form.elements.couleur.value = lu.couleur.valeur;
    marquer(form, 'couleur', lu.couleur.origine);
    if (lu.couleur.origine === 'deduit') deduit = true;
  }
  const millesime = Number(lu.millesime.valeur);
  if (lu.millesime.valeur !== null && Number.isInteger(millesime) && millesime >= 1900 && millesime <= new Date().getFullYear()) {
    form.elements.nonMillesime.checked = false;
    form.elements.millesime.disabled = false;
    remplirChamp(form, 'millesime', millesime, 'etiquette');
  }
  mettre('cepages', texte('cepages'));
  for (const nom of ['classement', 'elevage', 'certification', 'temperatureService', 'accords']) mettre(nom, texte(nom));
  if (lu.degre.valeur !== null) mettre('degre', String(lu.degre.valeur).replace('.', ','));
  mettreContenance(form, lu.contenance.valeur);
  return deduit;
}

// Complète seulement les champs VIDES avec des valeurs déduites.
// Renvoie le nombre de champs remplis.
function appliquerDeductions(form, deduit, couleurLibre) {
  let n = 0;
  for (const nom of ['appellation', 'region', 'pays', 'cepages', 'temperatureService', 'accords', 'degre']) {
    let valeur = deduit[nom] && deduit[nom].valeur;
    if (nom === 'degre' && valeur !== null && valeur !== undefined) valeur = texteCl(valeur);
    if (valeur && form.elements[nom].value.trim() === '') { remplirChamp(form, nom, valeur, 'deduit'); n++; }
  }
  const couleur = deduit.couleur && deduit.couleur.valeur;
  if (couleur && COULEURS.includes(couleur) && couleurLibre()) {
    form.elements.couleur.value = couleur;
    marquer(form, 'couleur', 'deduit');
    n++;
  }
  return n;
}

// Lit et vérifie le formulaire. Renvoie { champs } ou { erreur, champ }.
function lireFormulaire(form) {
  const v = (nom) => form.elements[nom].value.trim();
  const domaine = v('domaine');
  const cuvee = v('cuvee');
  if (!domaine && !cuvee) {
    return { erreur: 'Indiquez au moins le domaine ou la cuvée.', champ: 'domaine' };
  }

  let millesime = null;
  if (!form.elements.nonMillesime.checked) {
    const texte = v('millesime');
    const annee = new Date().getFullYear();
    if (!/^\d{4}$/.test(texte) || Number(texte) < 1900 || Number(texte) > annee) {
      return {
        erreur: `Le millésime doit comporter 4 chiffres, entre 1900 et ${annee}. Sinon, cochez « Non millésimé ».`,
        champ: 'millesime'
      };
    }
    millesime = Number(texte);
  }

  // Origines : les champs encore marqués « déduit » (non modifiés à la main) sont notés sur le vin.
  // Degré et contenance : facultatifs, virgule acceptée.
  let degre = null;
  if (v('degre')) {
    degre = lireNombre(v('degre'));
    if (degre === null || !/^\d+(?:[.,]\d+)?$/.test(v('degre').replace(/\s*(%\s*vol\.?|°|%)$/i, '').trim()) || degre < 0.5 || degre > 25) {
      return { erreur: 'Le degré doit être un nombre entre 0,5 et 25 (par exemple 13,5).', champ: 'degre' };
    }
  }
  let contenance = null;
  const choixContenance = form.elements.contenance.value;
  if (choixContenance === 'autre') {
    const t = v('contenanceAutre');
    if (t) {
      contenance = /^\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null;
      if (contenance === null || contenance < 5 || contenance > 1500) return { erreur: 'La contenance doit être un nombre de cl (par exemple 62).', champ: 'contenanceAutre' };
    }
  } else if (choixContenance) contenance = Number(choixContenance);

  const origines = {};
  for (const nom of ['appellation', 'region', 'pays', 'couleur', 'cepages', 'temperatureService', 'accords', 'degre']) {
    if (form.elements[nom].closest('.champ').classList.contains('champ-deduit')) origines[nom] = 'deduit';
  }
  return {
    champs: {
      domaine, cuvee, appellation: v('appellation'), region: v('region'), pays: v('pays'),
      couleur: form.elements.couleur.value, millesime, cepages: v('cepages'),
      classement: v('classement'), degre, contenance, elevage: v('elevage'), certification: v('certification'),
      temperatureService: v('temperatureService'), accords: v('accords'), notes: v('notes'), origines
    }
  };
}

function champTexte(nom, libelle, valeur, extra = '') {
  return `<label class="champ"><span>${libelle}</span>
    <input type="text" name="${nom}" value="${esc(valeur)}" autocomplete="off" ${extra}></label>`;
}

export async function vueFormulaire(racine, id = null) {
  const modification = id !== null;
  let vin = { domaine: '', cuvee: '', appellation: '', region: '', pays: 'France', couleur: 'Rouge', millesime: null, cepages: '', notes: '', contenance: 75 };
  let ligneCave = null;
  let nonMillesime = false;

  if (modification) {
    const existant = await db.vins.get(id);
    if (!existant) { location.hash = '#/vins'; return; }
    vin = existant;
    ligneCave = await db.cave.where('vinId').equals(id).first();
    nonMillesime = vin.millesime === null;
  }

  // Contenance : valeur de la liste, « Autre » pour une autre valeur, « Non renseignée » pour un vin sans contenance (modification).
  const contenanceConnue = typeof vin.contenance === 'number';
  const contenanceAutre = contenanceConnue && !CONTENANCES.includes(vin.contenance);
  const contenanceChoisie = contenanceConnue ? vin.contenance : null;

  racine.innerHTML = `
    ${entete({ titre: modification ? 'Modifier le vin' : 'Ajouter un vin', retour: modification ? `#/vin/${id}` : retourOrigine() })}
    ${modification ? '' : `
    <section class="page scan" id="zone-scan">
      <button type="button" class="bouton bouton-principal bouton-scan" id="bouton-scan">${ICONE_APPAREIL}<span>Scanner l'étiquette</span></button>
      <input type="file" id="fichier-scan" accept="image/*" hidden>
      <p class="scan-chargement" id="scan-chargement" role="status" hidden><i class="spinner" aria-hidden="true"></i> Lecture de l'étiquette en cours…</p>
      <p class="secondaire scan-avertissement" id="scan-avertissement" role="status" hidden>Cette photo est petite : la lecture peut être moins fiable. Rapprochez-vous si le résultat est faux.</p>
      <p class="erreur" id="scan-erreur" role="alert"></p>
      <div class="scan-erreur-actions" id="scan-erreur-actions" hidden>
        <button type="button" class="bouton bouton-principal" id="erreur-reessayer">Réessayer</button>
        <button type="button" class="bouton bouton-secondaire" id="erreur-manuelle">Saisir à la main</button>
      </div>
      <a href="#/reglages/cle" id="scan-reglages" class="lien-discret" hidden>Ouvrir les Réglages</a>
      <a href="#/reglages/cle" id="lien-cle" class="lien-discret" hidden>Ajoutez une clé API pour scanner les étiquettes</a>
      <div class="actions-scan" id="actions-scan">
        <button type="button" class="lien-discret" id="reprendre-photo" hidden>Reprendre une photo</button>
        <button type="button" class="lien-discret" id="choisir-photo">Choisir dans la photothèque</button>
        <button type="button" class="lien-discret" id="saisie-manuelle">Saisir à la main</button>
      </div>
    </section>`}
    <div class="page photo-scan" id="zone-photo" hidden>
      <img id="photo-scan" alt="Photo de l'étiquette">
      <p class="bandeau-verif" id="bandeau-verif" role="status" hidden>Vérifiez les informations lues sur l'étiquette</p>
    </div>
    <form class="page formulaire" novalidate ${modification ? '' : 'hidden'}>
      ${champTexte('domaine', 'Domaine / producteur', vin.domaine, 'autocapitalize="words"')}
      ${champTexte('cuvee', 'Cuvée', vin.cuvee, 'autocapitalize="words"')}
      ${champTexte('appellation', 'Appellation', vin.appellation, 'autocapitalize="words"')}
      <div class="champ-double">
        ${champTexte('region', 'Région', vin.region, 'autocapitalize="words"')}
        ${champTexte('pays', 'Pays', vin.pays, 'autocapitalize="words"')}
      </div>
      <label class="champ"><span>Couleur</span>
        <select name="couleur">
          ${COULEURS.map((c) => `<option ${c === vin.couleur ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select></label>
      <div class="champ-double champ-millesime">
        <label class="champ"><span>Millésime</span>
          <input type="text" name="millesime" inputmode="numeric" maxlength="4" autocomplete="off"
                 placeholder="ex. 2018" value="${vin.millesime ?? ''}" ${nonMillesime ? 'disabled' : ''}></label>
        <label class="case"><input type="checkbox" name="nonMillesime" ${nonMillesime ? 'checked' : ''}>
          <span>Non millésimé</span></label>
      </div>
      ${champTexte('cepages', 'Cépages', vin.cepages)}
      ${champTexte('classement', 'Classement (facultatif)', vin.classement ?? '', 'placeholder="ex. Grand Cru Classé en 1855" autocapitalize="sentences"')}
      <div class="champ-double">
        <label class="champ"><span>Degré (% vol.)</span>
          <input type="text" name="degre" inputmode="decimal" autocomplete="off" placeholder="ex. 13,5"
                 value="${typeof vin.degre === 'number' ? texteCl(vin.degre) : ''}"></label>
        <label class="champ"><span>Contenance</span>
          <select name="contenance">
            ${modification && !contenanceConnue ? '<option value="">Non renseignée</option>' : ''}
            ${CONTENANCES.map((c) => `<option value="${c}" ${c === contenanceChoisie ? 'selected' : ''}>${texteCl(c)} cl</option>`).join('')}
            <option value="autre" ${contenanceAutre ? 'selected' : ''}>Autre</option>
          </select></label>
      </div>
      <label class="champ" ${contenanceAutre ? '' : 'hidden'}><span>Contenance (cl)</span>
        <input type="text" name="contenanceAutre" inputmode="decimal" autocomplete="off" placeholder="ex. 62" value="${contenanceAutre ? texteCl(vin.contenance) : ''}"></label>
      ${champTexte('elevage', 'Élevage (facultatif)', vin.elevage ?? '', 'placeholder="ex. 18 mois en fût de chêne"')}
      ${champTexte('certification', 'Certification (facultatif)', vin.certification ?? '', 'placeholder="ex. Bio, Biodynamie, HVE"')}
      ${champTexte('temperatureService', 'Température de service', vin.temperatureService ?? '', 'placeholder="ex. 16–18 °C"')}
      <label class="champ"><span>Accords mets-vins</span>
        <textarea name="accords" rows="2" placeholder="ex. Agneau, fromages affinés">${esc(vin.accords ?? '')}</textarea></label>
      ${modification && ligneCave ? champTexte('emplacement', 'Emplacement en cave (facultatif)', ligneCave.emplacement || '') : ''}
      ${modification && ligneCave ? `<label class="champ"><span>Prix d'achat par bouteille (€), facultatif</span>
        <input type="text" name="prixAchat" inputmode="decimal" autocomplete="off" placeholder="ex. 24,50"
               value="${typeof ligneCave.prixAchat === 'number' ? String(ligneCave.prixAchat).replace('.', ',') : ''}"></label>` : ''}

      <label class="champ"><span>Notes personnelles (facultatif)</span>
        <textarea name="notes" rows="3">${esc(vin.notes)}</textarea></label>

      ${lireCleApi() ? `<div class="completer">
        <button type="button" class="bouton bouton-secondaire" id="bouton-completer">Compléter les champs manquants</button>
        <p class="erreur" role="alert" id="erreur-completer"></p>
      </div>` : ''}
      <p class="erreur" role="alert" id="erreur"></p>
      <div id="zone-actions" class="actions-formulaire"></div>
    </form>`;

  const form = racine.querySelector('form');
  const zoneErreur = racine.querySelector('#erreur');
  const zoneActions = racine.querySelector('#zone-actions');

  // « Non millésimé » grise le champ millésime.
  form.elements.nonMillesime.addEventListener('change', () => {
    form.elements.millesime.disabled = form.elements.nonMillesime.checked;
    if (form.elements.nonMillesime.checked) form.elements.millesime.value = '';
  });

  // Contenance « Autre » : champ libre en cl.
  form.elements.contenance.addEventListener('change', () => {
    form.elements.contenanceAutre.closest('.champ').hidden = form.elements.contenance.value !== 'autre';
  });

  // Modification : les champs déduits plus tôt portent leur marqueur.
  if (modification && vin.origines) {
    for (const [nom, o] of Object.entries(vin.origines)) if (o === 'deduit' && form.elements[nom] && form.elements[nom].value) marquer(form, nom, 'deduit');
  }

  // Couleur « libre » : à l'ajout, tant que l'utilisateur n'y a pas touché ; jamais en modification.
  let couleurTouchee = modification;
  form.elements.couleur.addEventListener('change', () => { couleurTouchee = true; });

  // Bouton « Compléter les champs manquants » (seulement si une clé est enregistrée).
  const boutonCompleter = racine.querySelector('#bouton-completer');
  if (boutonCompleter) {
    const zoneErreurCompleter = racine.querySelector('#erreur-completer');
    boutonCompleter.addEventListener('click', async () => {
      zoneErreurCompleter.textContent = '';
      const v = (nom) => form.elements[nom].value.trim();
      const connus = {};
      for (const nom of ['domaine', 'cuvee', 'appellation', 'region', 'pays', 'cepages']) if (v(nom)) connus[nom] = v(nom);
      if (!form.elements.nonMillesime.checked && v('millesime')) connus.millesime = v('millesime');
      if (couleurTouchee) connus.couleur = form.elements.couleur.value;
      if (!connus.domaine && !connus.cuvee && !connus.appellation) {
        zoneErreurCompleter.textContent = 'Renseignez d\u2019abord le domaine, la cuvée ou l\u2019appellation.';
        return;
      }
      if (!navigator.onLine) { zoneErreurCompleter.textContent = messageErreur(new ErreurScan('hors-ligne')); return; }
      boutonCompleter.disabled = true;
      boutonCompleter.textContent = 'Recherche en cours…';
      try {
        const deduit = await completerChamps(lireCleApi(), connus);
        const n = appliquerDeductions(form, deduit, () => !couleurTouchee);
        if (n > 0) toast(n === 1 ? '1 champ complété, à vérifier' : `${n} champs complétés, à vérifier`);
        else toast('Rien à compléter');
      } catch (erreur) {
        zoneErreurCompleter.textContent = messageErreur(erreur instanceof ErreurScan ? erreur : new ErreurScan('autre'));
      } finally {
        boutonCompleter.disabled = false;
        boutonCompleter.textContent = 'Compléter les champs manquants';
      }
    });
  }

  // Vérifie, affiche l'erreur éventuelle, renvoie les champs si tout est bon.
  function valider() {
    zoneErreur.textContent = '';
    const resultat = lireFormulaire(form);
    if (resultat.erreur) {
      zoneErreur.textContent = resultat.erreur;
      form.elements[resultat.champ].focus();
      return null;
    }
    return resultat.champs;
  }

  if (modification) {
    zoneActions.innerHTML = '<button type="submit" class="bouton bouton-principal">Enregistrer</button>';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const champs = valider();
      if (!champs) return;
      const emplacement = form.elements.emplacement ? form.elements.emplacement.value.trim() : undefined;
      let prixAchat;
      if (form.elements.prixAchat) {
        const prix = lirePrix(form.elements.prixAchat.value);
        if (prix.erreur) { zoneErreur.textContent = prix.erreur; form.elements.prixAchat.focus(); return; }
        prixAchat = prix.valeur;
      }
      await modifierVin(id, champs, emplacement, prixAchat);
      toast('Modifications enregistrées');
      location.hash = `#/vin/${id}`;
    });
    return;
  }

  // Scan d'étiquette (ajout seulement).
  let photo = null; // miniature (Blob) du scan
  let fichierCourant = null; // photo en cours (pour « Réessayer » sans en reprendre une)
  let imagePrete = null; // image déjà réduite : « Réessayer » ne la recalcule pas
  let occupe = false;
  const el = (idElement) => racine.querySelector('#' + idElement);
  const afficherFormulaire = () => { form.hidden = false; };
  const boutonsPhoto = ['bouton-scan', 'reprendre-photo', 'choisir-photo'];
  const bloquer = (oui) => { for (const i of boutonsPhoto) el(i).disabled = oui; el('erreur-reessayer').disabled = oui; };

  // Arrivée depuis le + (photo prise, caméra annulée, ou pas de clé) : ce que l'écran propose.
  const intention = consommerIntention();
  const venuDuPlus = Boolean(intention.photo || intention.annule || intention.manuel);
  if (venuDuPlus) {
    el('bouton-scan').hidden = true; // la caméra s'ouvre déjà depuis le + : actions secondaires seulement
    el('saisie-manuelle').hidden = true; // le formulaire est le mode manuel
    el('reprendre-photo').hidden = false;
  }
  if (intention.annule || intention.manuel) { afficherFormulaire(); }
  if (intention.manuel) {
    for (const i of boutonsPhoto) el(i).hidden = true;
    el('lien-cle').hidden = false;
  }

  el('saisie-manuelle').addEventListener('click', () => {
    afficherFormulaire();
    form.elements.domaine.focus();
  });
  el('erreur-manuelle').addEventListener('click', () => {
    el('scan-erreur').textContent = '';
    el('scan-erreur-actions').hidden = true;
    el('scan-reglages').hidden = true;
    afficherFormulaire();
    form.elements.domaine.focus();
  });
  // Sans clé ou hors ligne, inutile d'ouvrir l'appareil photo depuis cet écran.
  const ouvrirAppareil = () => {
    el('scan-erreur').textContent = '';
    el('scan-erreur-actions').hidden = true;
    el('scan-reglages').hidden = true;
    if (!lireCleApi()) return erreurScan(new ErreurScan('cle'));
    if (!navigator.onLine) return erreurScan(new ErreurScan('hors-ligne'));
    ouvrirCamera(); // synchrone, dans le geste de l'utilisateur
  };
  el('bouton-scan').addEventListener('click', ouvrirAppareil);
  el('reprendre-photo').addEventListener('click', ouvrirAppareil);
  // Photothèque : input sans « capture », iOS propose photothèque et fichiers.
  el('choisir-photo').addEventListener('click', () => el('fichier-scan').click());

  function erreurScan(erreur) {
    el('scan-erreur').textContent = messageErreur(erreur);
    const reglages = ['cle', 'invalide', 'credit'].includes(erreur.type);
    el('scan-reglages').hidden = !reglages;
    el('scan-erreur-actions').hidden = erreur.type === 'cle'; // sans clé : rien à réessayer
  }

  // Lance (ou relance) le scan de la photo courante.
  async function executer() {
    if (occupe || !fichierCourant) return;
    occupe = true;
    el('scan-erreur').textContent = '';
    el('scan-erreur-actions').hidden = true;
    el('scan-reglages').hidden = true;
    el('scan-avertissement').hidden = true;
    el('scan-chargement').hidden = false;
    bloquer(true);
    try {
      if (!imagePrete) {
        imagePrete = await preparerImage(fichierCourant);
        photo = imagePrete.miniature;
        el('photo-scan').src = adressePhoto(photo);
        el('zone-photo').hidden = false;
      }
      // Même en cas d'échec ensuite, la photo est gardée et la saisie manuelle reste possible.
      afficherFormulaire();
      el('scan-avertissement').hidden = !imagePrete.petite;
      if (!lireCleApi()) return erreurScan(new ErreurScan('cle'));
      if (!navigator.onLine) return erreurScan(new ErreurScan('hors-ligne'));
      try {
        const lu = await lireEtiquette(lireCleApi(), imagePrete.base64, imagePrete.info);
        const deduit = prerempli(form, lu);
        couleurTouchee = lu.couleur.valeur !== null;
        el('bandeau-verif').textContent = deduit
          ? 'Vérifiez les informations : certaines sont déduites'
          : "Vérifiez les informations lues sur l'étiquette";
        el('bandeau-verif').hidden = false;
        el('saisie-manuelle').hidden = true;
        el('bouton-scan').querySelector('span').textContent = 'Scanner une autre étiquette';
      } catch (erreur) {
        erreurScan(erreur instanceof ErreurScan ? erreur : new ErreurScan('autre'));
        if (!(erreur instanceof ErreurScan)) console.error('Scan : erreur inattendue', erreur.name);
      }
    } catch (erreur) {
      imagePrete = null;
      erreurScan(erreur instanceof ErreurScan ? erreur : new ErreurScan('image'));
    } finally {
      el('scan-chargement').hidden = true;
      bloquer(false);
      occupe = false;
    }
  }

  // Nouvelle photo (caméra du +, « Reprendre », photothèque).
  function nouvellePhoto(fichier) {
    if (occupe || !fichier) return;
    fichierCourant = fichier;
    imagePrete = null;
    executer();
  }
  el('erreur-reessayer').addEventListener('click', executer);
  surPhoto(el('zone-scan'), nouvellePhoto);
  el('fichier-scan').addEventListener('change', () => {
    const fichier = el('fichier-scan').files[0];
    el('fichier-scan').value = '';
    nouvellePhoto(fichier);
  });
  if (intention.photo) nouvellePhoto(intention.photo);

  // Ajout : deux destinations possibles.
  const quantite = selecteurQuantite(1, 1);
  zoneActions.append(
    html(`<div class="bloc-cave">
      <h2 class="etiquette-or">Où ranger ce vin ?</h2>
      <div class="ligne-quantite"><span>Quantité</span><span id="place-quantite"></span></div>
      <label class="champ"><span>Emplacement (facultatif)</span>
        <input type="text" name="emplacement" placeholder="ex. casier 2, étagère du haut" autocomplete="off"></label>
      <label class="champ"><span>Prix d'achat par bouteille (€), facultatif</span>
        <input type="text" name="prixAchat" inputmode="decimal" placeholder="ex. 24,50" autocomplete="off"></label>
      <button type="submit" class="bouton bouton-principal">Ajouter à la cave</button>
    </div>`),
    html('<button type="button" id="bouton-souhaits" class="bouton bouton-secondaire">Ajouter à mes envies</button>')
  );
  zoneActions.querySelector('#place-quantite').replaceWith(quantite);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const champs = valider();
    if (!champs) return;
    const prix = lirePrix(form.elements.prixAchat.value);
    if (prix.erreur) { zoneErreur.textContent = prix.erreur; form.elements.prixAchat.focus(); return; }
    await ajouterVin({ ...champs, photo }, 'cave', {
      quantite: quantite.valeur, emplacement: form.elements.emplacement.value.trim(), prixAchat: prix.valeur
    });
    toast('Vin ajouté à la cave');
    location.hash = '#/vins';
  });

  zoneActions.querySelector('#bouton-souhaits').addEventListener('click', async () => {
    const champs = valider();
    if (!champs) return;
    await ajouterVin({ ...champs, photo }, 'souhaits');
    toast('Vin ajouté à mes envies');
    location.hash = '#/vins/envies';
  });
}
