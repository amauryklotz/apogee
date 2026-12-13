// Écran « Ajouter un vin » (saisie manuelle) et « Modifier » (même formulaire, prérempli).
import { db, ajouterVin, modifierVin } from './db.js';
import { esc, html, COULEURS } from './util.js';
import { entete, selecteurQuantite, toast } from './ui.js';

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
    <form class="page formulaire" novalidate>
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
      await modifierVin(id, champs, emplacement);
      toast('Modifications enregistrées');
      location.hash = `#/vin/${id}`;
    });
    return;
  }

  // Ajout : deux destinations possibles.
  const quantite = selecteurQuantite(1, 1);
  zoneActions.append(
    html(`<div class="bloc-cave">
      <h2 class="etiquette-or">Où ranger ce vin ?</h2>
      <div class="ligne-quantite"><span>Quantité</span><span id="place-quantite"></span></div>
      <label class="champ"><span>Emplacement (facultatif)</span>
        <input type="text" name="emplacement" placeholder="ex. casier 2, étagère du haut" autocomplete="off"></label>
      <button type="submit" class="bouton bouton-principal">Ajouter à la cave</button>
    </div>`),
    html('<button type="button" id="bouton-souhaits" class="bouton bouton-secondaire">Ajouter aux souhaits</button>')
  );
  zoneActions.querySelector('#place-quantite').replaceWith(quantite);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const champs = valider();
    if (!champs) return;
    await ajouterVin(champs, 'cave', { quantite: quantite.valeur, emplacement: form.elements.emplacement.value.trim() });
    toast('Vin ajouté à la cave');
    location.hash = '#/cave';
  });

  zoneActions.querySelector('#bouton-souhaits').addEventListener('click', async () => {
    const champs = valider();
    if (!champs) return;
    await ajouterVin(champs, 'souhaits');
    toast('Vin ajouté aux souhaits');
    location.hash = '#/souhaits';
  });
}
