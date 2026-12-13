// Écran « Fiche vin ».
import {
  lireFiche, boireBouteille, ajouterBouteille, mettreEnCave, mettreAuxSouhaits, supprimerVin
} from './db.js';
import { esc, html, pastille, formaterDate, pluriel } from './util.js';
import { entete, feuille, confirmer, selecteurQuantite, toast } from './ui.js';

const ligneDetail = (libelle, valeur) => valeur
  ? `<div class="detail"><dt>${libelle}</dt><dd>${esc(valeur)}</dd></div>` : '';

export async function vueFiche(racine, id) {
  const fiche = await lireFiche(id);
  if (!fiche) {
    racine.innerHTML = `${entete({ titre: 'Vin introuvable', retour: '#/cave' })}
      <section class="page"><div class="etat-vide"><p>Ce vin n'existe plus.</p>
      <a class="bouton bouton-principal" href="#/cave">Retour à la cave</a></div></section>`;
    return;
  }
  const { vin, cave, souhait, consommations } = fiche;
  const rafraichir = () => vueFiche(racine, id);

  const blocCave = cave ? `
    <section class="carte-fiche">
      <h2 class="etiquette-or">En cave</h2>
      <p class="grande-quantite"><strong>${cave.quantite}</strong> ${cave.quantite > 1 ? 'bouteilles' : 'bouteille'}</p>
      ${cave.emplacement ? `<p class="secondaire">Emplacement : ${esc(cave.emplacement)}</p>` : ''}
      <div class="actions">
        <button type="button" class="bouton bouton-principal" data-action="boire">Boire une bouteille</button>
        <button type="button" class="bouton bouton-secondaire" data-action="ajouter-bouteille">Ajouter une bouteille</button>
      </div>
    </section>` : '';

  const blocSouhait = souhait ? `
    <section class="carte-fiche">
      <h2 class="etiquette-or">Dans mes souhaits</h2>
      ${souhait.note ? `<p>${esc(souhait.note)}</p>` : ''}
      <p class="secondaire">Ajouté le ${formaterDate(souhait.dateAjout)}</p>
      <div class="actions">
        <button type="button" class="bouton bouton-principal" data-action="passer-en-cave">Passer en cave</button>
      </div>
    </section>` : '';

  // Vin ni en cave ni en souhaits (par exemple toutes les bouteilles sont bues).
  const blocAucun = !cave && !souhait ? `
    <section class="carte-fiche">
      <h2 class="etiquette-or">Hors cave</h2>
      <p class="secondaire">Ce vin n'est plus en cave. Il reste dans l'historique.</p>
      <div class="actions">
        <button type="button" class="bouton bouton-principal" data-action="passer-en-cave">Remettre en cave</button>
        <button type="button" class="bouton bouton-secondaire" data-action="aux-souhaits">Ajouter aux souhaits</button>
      </div>
    </section>` : '';

  const historique = consommations.length === 0
    ? '<p class="secondaire">Aucune bouteille bue pour l\'instant.</p>'
    : `<ul class="historique">${consommations.map((c) => `
        <li><span class="historique-date">${formaterDate(c.date)}</span>
        ${c.note ? `<span class="historique-note">${esc(c.note)}</span>` : ''}</li>`).join('')}</ul>`;

  racine.innerHTML = `
    ${entete({ titre: 'Fiche vin', retour: '#/cave', action: { libelle: 'Modifier', href: `#/modifier/${id}` } })}
    <article class="page fiche">
      <div class="fiche-titre">
        <h2 class="fiche-domaine">${esc(vin.domaine || vin.cuvee)}</h2>
        ${vin.domaine && vin.cuvee ? `<p class="fiche-cuvee">${esc(vin.cuvee)}</p>` : ''}
        <p class="fiche-couleur">${pastille(vin.couleur)} <span>${esc(vin.couleur)}</span></p>
      </div>

      ${blocCave}${blocSouhait}${blocAucun}

      <section class="carte-fiche">
        <h2 class="etiquette-or">Détails</h2>
        <dl class="details">
          ${ligneDetail('Appellation', vin.appellation)}
          ${ligneDetail('Région', vin.region)}
          ${ligneDetail('Pays', vin.pays)}
          ${ligneDetail('Millésime', vin.millesime ? String(vin.millesime) : 'Non millésimé')}
          ${ligneDetail('Cépages', vin.cepages)}
          ${ligneDetail('Notes', vin.notes)}
        </dl>
      </section>

      <section class="carte-fiche">
        <h2 class="etiquette-or">Fenêtre de dégustation</h2>
        <p><span class="pastille-source">Aucune source</span></p>
        <p class="secondaire">La recherche des sources arrive à une prochaine étape.</p>
      </section>

      <section class="carte-fiche">
        <h2 class="etiquette-or">Bouteilles bues</h2>
        ${historique}
      </section>

      <button type="button" class="bouton bouton-danger-discret" data-action="supprimer">Supprimer ce vin</button>
    </article>`;

  // Une seule écoute pour tous les boutons de la fiche.
  racine.querySelector('.fiche').addEventListener('click', async (e) => {
    const bouton = e.target.closest('[data-action]');
    if (!bouton) return;
    const action = bouton.dataset.action;

    if (action === 'boire') {
      const note = html('<label class="champ"><span>Note (facultatif)</span><textarea rows="3" placeholder="Impressions, occasion, accord…"></textarea></label>');
      const choix = await feuille({
        titre: 'Boire une bouteille',
        message: cave.quantite > 1
          ? `Il restera ${pluriel(cave.quantite - 1, 'bouteille', 'bouteilles')}.`
          : 'C\'est la dernière : le vin sortira de la cave mais restera dans l\'historique.',
        corps: note,
        boutons: [{ id: 'ok', libelle: 'Boire', style: 'principal' }, { id: 'non', libelle: 'Annuler' }]
      });
      if (choix !== 'ok') return;
      await boireBouteille(id, note.querySelector('textarea').value.trim());
      toast('Bonne dégustation !');
      rafraichir();
    }

    if (action === 'ajouter-bouteille') {
      await ajouterBouteille(id);
      rafraichir();
    }

    if (action === 'passer-en-cave') {
      const quantite = selecteurQuantite(1, 1);
      const corps = html('<div class="ligne-quantite"><span>Quantité</span></div>');
      corps.append(quantite);
      const choix = await feuille({
        titre: 'Passer en cave', message: 'Combien de bouteilles ?', corps,
        boutons: [{ id: 'ok', libelle: 'Mettre en cave', style: 'principal' }, { id: 'non', libelle: 'Annuler' }]
      });
      if (choix !== 'ok') return;
      await mettreEnCave(id, quantite.valeur);
      toast('Vin mis en cave');
      rafraichir();
    }

    if (action === 'aux-souhaits') {
      await mettreAuxSouhaits(id);
      rafraichir();
    }

    if (action === 'supprimer') {
      const ok = await confirmer({
        titre: 'Supprimer ce vin ?',
        message: 'Le vin, sa quantité en cave et son historique seront effacés définitivement.',
        libelleOk: 'Supprimer', danger: true
      });
      if (!ok) return;
      await supprimerVin(id);
      toast('Vin supprimé');
      location.hash = '#/cave';
    }
  });
}
