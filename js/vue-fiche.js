// Écran « Fiche vin ».
import {
  lireFiche, boireBouteille, ajouterBouteille, mettreEnCave, mettreAuxSouhaits, supprimerVin,
  ajouterFenetre, supprimerFenetre, definirReference
} from './db.js';
import { esc, html, pastille, pastilleStatut, adressePhoto, formaterDate, dateDuJour, pluriel } from './util.js';
import { entete, feuille, confirmer, selecteurQuantite, toast } from './ui.js';
import { calculerStatut, TYPES_SOURCE } from './estimation.js';
import { friseEstimation, friseSourcee } from './frise.js';
import { lireConservation } from './prefs.js';

// Lien sûr : on n'ouvre que des adresses http(s).
function lienValide(texte) {
  try {
    const u = new URL(texte);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}

// Feuille « Ajouter une fenêtre sourcée ». Renvoie la fenêtre saisie, ou null si annulée.
async function saisirFenetre(vinId) {
  const corps = html(`<div class="formulaire">
    <label class="champ"><span>Source (obligatoire)</span>
      <input type="text" name="source" placeholder="ex. Fiche technique du domaine" autocomplete="off"></label>
    <label class="champ"><span>Type de source</span>
      <select name="type">${TYPES_SOURCE.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label>
    <div class="champ-double">
      <label class="champ"><span>Début (année)</span>
        <input type="text" name="debut" inputmode="numeric" maxlength="4" placeholder="2024" autocomplete="off"></label>
      <label class="champ"><span>Fin (année)</span>
        <input type="text" name="fin" inputmode="numeric" maxlength="4" placeholder="2030" autocomplete="off"></label>
    </div>
    <label class="champ"><span>Lien (facultatif)</span>
      <input type="url" name="url" inputmode="url" placeholder="https://…" autocomplete="off" autocapitalize="off"></label>
    <label class="champ"><span>Extrait (facultatif)</span>
      <textarea name="extrait" rows="3" placeholder="Phrase de la source qui donne la fenêtre"></textarea></label>
  </div>`);
  const champ = (nom) => corps.querySelector(`[name=${nom}]`);
  let erreur = '';

  // La feuille est rouverte avec les mêmes champs tant que la saisie est incorrecte.
  for (;;) {
    const choix = await feuille({
      titre: 'Fenêtre sourcée', erreur, corps,
      boutons: [{ id: 'ok', libelle: 'Ajouter', style: 'principal' }, { id: 'non', libelle: 'Annuler' }]
    });
    if (choix !== 'ok') return null;

    const source = champ('source').value.trim();
    const debut = champ('debut').value.trim();
    const fin = champ('fin').value.trim();
    const texteLien = champ('url').value.trim();
    const anneeMax = new Date().getFullYear() + 100;
    if (!source) { erreur = 'Indiquez le nom de la source.'; continue; }
    if (!/^\d{4}$/.test(debut) || !/^\d{4}$/.test(fin) || Number(debut) < 1900 || Number(fin) > anneeMax) {
      erreur = 'Les années doivent comporter 4 chiffres (par exemple 2024).'; continue;
    }
    if (Number(fin) < Number(debut)) { erreur = "L'année de fin doit être égale ou postérieure au début."; continue; }
    const url = texteLien ? lienValide(texteLien) : '';
    if (texteLien && !url) { erreur = "Le lien doit commencer par http:// ou https://."; continue; }

    return {
      vinId, source, type: champ('type').value, anneeDebut: Number(debut), anneeFin: Number(fin),
      url, extrait: champ('extrait').value.trim(), dateConsultation: dateDuJour(), reference: false
    };
  }
}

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
  const { vin, cave, souhait, consommations, fenetres } = fiche;
  const aujourdhui = new Date();
  const statut = calculerStatut(vin, { cave, fenetres, conservation: lireConservation(), aujourdhui });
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

  // Section « Fenêtre de dégustation » : frise de la source de référence, ou de l'estimation.
  const est = statut.estimation;
  const blocEstimation = `${friseEstimation(est, aujourdhui)}<p class="secondaire">${esc(est.explication)}</p>`;
  let blocFenetre;
  if (statut.reference) {
    const r = statut.reference;
    blocFenetre = `${friseSourcee(r, aujourdhui)}
      <p class="secondaire">Source : ${esc(r.source)} (${esc(r.type)}), ${r.anneeDebut}–${r.anneeFin}</p>
      <details class="repliable"><summary>Voir l'estimation Apogée</summary>
        <p class="secondaire">Phase estimée : ${esc(est.libelle)}</p>${blocEstimation}</details>`;
  } else {
    blocFenetre = `${blocEstimation}
      <p class="secondaire">Ajoutez une source pour remplacer cette estimation.</p>`;
  }

  const listeSources = fenetres.length === 0 ? '' : `<ul class="sources">${fenetres.map((f) => {
    const estRef = statut.reference && statut.reference.id === f.id;
    const lien = f.url && lienValide(f.url);
    return `<li>
      <p><span class="type-source">${esc(f.type)}</span>
        ${lien ? `<a href="${esc(lien)}" target="_blank" rel="noopener noreferrer">${esc(f.source)}</a>` : esc(f.source)}</p>
      <p class="secondaire">${f.anneeDebut}–${f.anneeFin} · consultée le ${formaterDate(f.dateConsultation)}</p>
      ${f.extrait ? `<p class="source-extrait">${esc(f.extrait)}</p>` : ''}
      <div class="source-actions">
        <button type="button" class="bouton-lien" data-action="reference" data-id="${f.id}" aria-pressed="${estRef}">
          ${estRef ? 'Référence ✓' : 'Choisir comme référence'}</button>
        <button type="button" class="bouton-lien bouton-lien-danger" data-action="supprimer-fenetre" data-id="${f.id}">Supprimer</button>
      </div></li>`;
  }).join('')}</ul>`;

  racine.innerHTML = `
    ${entete({ titre: 'Fiche vin', retour: '#/cave', action: { libelle: 'Modifier', href: `#/modifier/${id}` } })}
    <article class="page fiche">
      ${vin.photo instanceof Blob ? `<img class="fiche-photo" src="${adressePhoto(vin.photo)}" alt="Étiquette de ${esc(vin.domaine || vin.cuvee)}">` : ''}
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

      <section class="carte-fiche fiche-fenetre">
        <h2 class="etiquette-or">Fenêtre de dégustation</h2>
        <p>${pastilleStatut(statut.phase, statut.libelle)}</p>
        ${blocFenetre}
        ${listeSources}
        <button type="button" class="bouton bouton-secondaire" data-action="ajouter-fenetre">Ajouter une fenêtre sourcée</button>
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

    if (action === 'ajouter-fenetre') {
      const fenetre = await saisirFenetre(id);
      if (!fenetre) return;
      await ajouterFenetre(fenetre);
      toast('Fenêtre sourcée ajoutée');
      rafraichir();
    }

    if (action === 'reference') {
      // Un second toucher sur la référence revient au choix automatique.
      const fenetreId = Number(bouton.dataset.id);
      const dejaMarquee = fenetres.some((f) => f.id === fenetreId && f.reference);
      await definirReference(id, dejaMarquee ? null : fenetreId);
      rafraichir();
    }

    if (action === 'supprimer-fenetre') {
      const ok = await confirmer({
        titre: 'Supprimer cette fenêtre ?', message: 'La fenêtre sourcée sera effacée de ce vin.',
        libelleOk: 'Supprimer', danger: true
      });
      if (!ok) return;
      await supprimerFenetre(Number(bouton.dataset.id));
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
