// Écran « Ajouter un vin » (saisie manuelle) et « Modifier » (même formulaire, prérempli).
import { db, ajouterVin, modifierVin } from './db.js';
import { esc, html, normaliser, adressePhoto, lirePrix, COULEURS } from './util.js';
import { entete, selecteurQuantite, toast } from './ui.js';
import { lireCleApi } from './prefs.js';
import { preparerImage, lireEtiquette, messageErreur, ErreurScan } from './scan.js';

const ICONE_APPAREIL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>`;

// Écrit une valeur lue par le scan dans un champ et le marque visuellement.
// Un champ marqué perd son marqueur dès que l'utilisateur le modifie.
function remplirChamp(form, nom, valeur) {
  if (valeur === null || valeur === undefined || String(valeur).trim() === '') return;
  const champ = form.elements[nom];
  champ.value = String(valeur).trim();
  const etiquette = champ.closest('.champ');
  etiquette.classList.add('champ-scan');
  champ.addEventListener('input', () => etiquette.classList.remove('champ-scan'), { once: true });
}

// Reporte le résultat du scan dans le formulaire.
function prerempli(form, lu) {
  const texte = (v) => (typeof v === 'string' ? v : '');
  remplirChamp(form, 'domaine', texte(lu.domaine));
  // Les mentions (« 1er cru »…) sont ajoutées à la cuvée pour que l'estimation reconnaisse le niveau.
  const mentions = texte(lu.mentions).trim();
  let cuvee = texte(lu.cuvee).trim();
  if (mentions && !normaliser(cuvee).includes(normaliser(mentions))) cuvee = [cuvee, mentions].filter(Boolean).join(' ');
  remplirChamp(form, 'cuvee', cuvee);
  remplirChamp(form, 'appellation', texte(lu.appellation));
  remplirChamp(form, 'region', texte(lu.region));
  remplirChamp(form, 'pays', texte(lu.pays));
  if (COULEURS.includes(lu.couleur)) {
    form.elements.couleur.value = lu.couleur;
    form.elements.couleur.closest('.champ').classList.add('champ-scan');
    form.elements.couleur.addEventListener('change', () => form.elements.couleur.closest('.champ').classList.remove('champ-scan'), { once: true });
  }
  const millesime = Number(lu.millesime);
  if (Number.isInteger(millesime) && millesime >= 1900 && millesime <= new Date().getFullYear()) {
    form.elements.nonMillesime.checked = false;
    form.elements.millesime.disabled = false;
    remplirChamp(form, 'millesime', millesime);
  }
  remplirChamp(form, 'cepages', texte(lu.cepages));
  remplirChamp(form, 'notes', texte(lu.remarques));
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

  return {
    champs: {
      domaine, cuvee, appellation: v('appellation'), region: v('region'), pays: v('pays'),
      couleur: form.elements.couleur.value, millesime, cepages: v('cepages'), notes: v('notes')
    }
  };
}

function champTexte(nom, libelle, valeur, extra = '') {
  return `<label class="champ"><span>${libelle}</span>
    <input type="text" name="${nom}" value="${esc(valeur)}" autocomplete="off" ${extra}></label>`;
}

export async function vueFormulaire(racine, id = null) {
  const modification = id !== null;
  let vin = { domaine: '', cuvee: '', appellation: '', region: '', pays: 'France', couleur: 'Rouge', millesime: null, cepages: '', notes: '' };
  let ligneCave = null;
  let nonMillesime = false;

  if (modification) {
    const existant = await db.vins.get(id);
    if (!existant) { location.hash = '#/cave'; return; }
    vin = existant;
    ligneCave = await db.cave.where('vinId').equals(id).first();
    nonMillesime = vin.millesime === null;
  }

  racine.innerHTML = `
    ${entete({ titre: modification ? 'Modifier le vin' : 'Ajouter un vin', retour: modification ? `#/vin/${id}` : '#/cave' })}
    ${modification ? '' : `
    <section class="page scan" id="zone-scan">
      <button type="button" class="bouton bouton-principal bouton-scan" id="bouton-scan">${ICONE_APPAREIL}<span>Scanner l'étiquette</span></button>
      <input type="file" id="fichier-scan" accept="image/*" hidden>
      <p class="scan-chargement" id="scan-chargement" role="status" hidden><i class="spinner" aria-hidden="true"></i> Lecture de l'étiquette en cours…</p>
      <p class="erreur" id="scan-erreur" role="alert"></p>
      <a href="#/reglages" id="scan-reglages" class="lien-discret" hidden>Ouvrir les Réglages</a>
      <button type="button" class="lien-discret" id="saisie-manuelle">Saisir à la main</button>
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
      <label class="champ"><span>Notes</span>
        <textarea name="notes" rows="3">${esc(vin.notes)}</textarea></label>
      ${modification && ligneCave ? champTexte('emplacement', 'Emplacement en cave (facultatif)', ligneCave.emplacement || '') : ''}
      ${modification && ligneCave ? `<label class="champ"><span>Prix d'achat par bouteille (€), facultatif</span>
        <input type="text" name="prixAchat" inputmode="decimal" autocomplete="off" placeholder="ex. 24,50"
               value="${typeof ligneCave.prixAchat === 'number' ? String(ligneCave.prixAchat).replace('.', ',') : ''}"></label>` : ''}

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
  const el = (idElement) => racine.querySelector('#' + idElement);
  const afficherFormulaire = () => { form.hidden = false; };
  el('saisie-manuelle').addEventListener('click', () => {
    afficherFormulaire();
    form.elements.domaine.focus();
  });
  el('bouton-scan').addEventListener('click', () => {
    el('scan-erreur').textContent = '';
    el('scan-reglages').hidden = true;
    // Sans clé ou hors ligne, inutile d'ouvrir l'appareil photo.
    if (!lireCleApi()) return erreurScan(new ErreurScan('cle'), true);
    if (!navigator.onLine) return erreurScan(new ErreurScan('hors-ligne'), false);
    el('fichier-scan').click();
  });

  function erreurScan(erreur, versReglages) {
    el('scan-erreur').textContent = messageErreur(erreur);
    el('scan-reglages').hidden = !versReglages;
  }

  el('fichier-scan').addEventListener('change', async () => {
    const fichier = el('fichier-scan').files[0];
    el('fichier-scan').value = '';
    if (!fichier) return;
    el('scan-erreur').textContent = '';
    el('scan-chargement').hidden = false;
    el('bouton-scan').disabled = true;
    try {
      const image = await preparerImage(fichier);
      photo = image.miniature;
      el('photo-scan').src = adressePhoto(photo);
      el('zone-photo').hidden = false;
      // Même en cas d'échec ensuite, la photo est gardée et la saisie manuelle reste possible.
      afficherFormulaire();
      try {
        const lu = await lireEtiquette(lireCleApi(), image.base64);
        prerempli(form, lu);
        el('bandeau-verif').hidden = false;
        el('saisie-manuelle').hidden = true;
        el('bouton-scan').querySelector('span').textContent = 'Scanner une autre étiquette';
      } catch (erreur) {
        erreurScan(erreur instanceof ErreurScan ? erreur : new ErreurScan('autre'), false);
        if (!(erreur instanceof ErreurScan)) console.error('Scan : erreur inattendue', erreur.name);
      }
    } catch (erreur) {
      erreurScan(erreur instanceof ErreurScan ? erreur : new ErreurScan('image'), false);
    } finally {
      el('scan-chargement').hidden = true;
      el('bouton-scan').disabled = false;
    }
  });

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
    html('<button type="button" id="bouton-souhaits" class="bouton bouton-secondaire">Ajouter aux souhaits</button>')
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
    location.hash = '#/cave';
  });

  zoneActions.querySelector('#bouton-souhaits').addEventListener('click', async () => {
    const champs = valider();
    if (!champs) return;
    await ajouterVin({ ...champs, photo }, 'souhaits');
    toast('Vin ajouté aux souhaits');
    location.hash = '#/souhaits';
  });
}
