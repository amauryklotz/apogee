// Écrans « Ma cave » et « Souhaits » : même présentation, la cave ajoute la quantité et le statut.
import { listerCave, listerSouhaits, fenetresParVin } from './db.js';
import { esc, normaliser, pastille, pastilleStatut, adressePhoto, pluriel, appellationMillesime } from './util.js';
import { calculerStatut, URGENCE } from './estimation.js';
import { lireConservation } from './prefs.js';

export const vueCave = (racine) => afficher(racine, 'cave');
export const vueSouhaits = (racine) => afficher(racine, 'souhaits');

// Filtre de la cave, gardé quand on va sur une fiche puis qu'on revient.
let filtre = 'tous';
const FILTRES = [['tous', 'Tous'], ['boire', 'À boire'], ['garde', 'En garde']];

async function afficher(racine, type) {
  const estCave = type === 'cave';
  const elements = estCave ? await listerCave() : await listerSouhaits();

  // Statut de chaque vin (cave seulement).
  if (estCave) {
    const fenetres = await fenetresParVin();
    const conservation = lireConservation();
    const aujourdhui = new Date();
    for (const x of elements) {
      x.statut = calculerStatut(x.vin, { cave: x.ligne, fenetres: fenetres[x.vin.id] || [], conservation, aujourdhui });
    }
  }
  const nbUrgents = elements.filter((x) => x.statut && ['declin', 'passe'].includes(x.statut.phase)).length;

  // Tri par domaine (ou cuvée), puis millésime.
  const nomAffiche = (v) => v.domaine || v.cuvee || '';
  const parNom = (a, b) =>
    nomAffiche(a.vin).localeCompare(nomAffiche(b.vin), 'fr') ||
    (a.vin.millesime || 0) - (b.vin.millesime || 0);
  elements.sort(parNom);

  racine.innerHTML = `
    <header class="entete entete-accueil">
      <img class="logo" src="./icons/apogee-logo.svg" alt="" width="40" height="32">
      <h1 class="entete-titre">${estCave ? 'Apogée' : 'Souhaits'}</h1>
    </header>
    <section class="page">
      <p class="resume" id="resume"></p>
      ${estCave && nbUrgents > 0 ? `<button type="button" class="bandeau-urgent" id="bandeau-urgent">
        ${pluriel(nbUrgents, 'vin', 'vins')} à boire vite</button>` : ''}
      ${estCave && elements.length > 0 ? `<div class="segments" role="group" aria-label="Filtrer la cave">
        ${FILTRES.map(([id, libelle]) => `<button type="button" data-filtre="${id}" aria-pressed="${id === filtre}">${libelle}</button>`).join('')}
      </div>` : ''}
      <div class="recherche">
        <input type="search" id="recherche" placeholder="Domaine, cuvée, appellation, millésime"
               aria-label="Rechercher un vin" autocomplete="off" autocapitalize="off" enterkeyhint="search">
      </div>
      <div id="liste" class="liste"></div>
    </section>`;

  const zoneListe = racine.querySelector('#liste');
  const zoneResume = racine.querySelector('#resume');
  const champ = racine.querySelector('#recherche');

  // Résumé : nombre de bouteilles (cave) ou de vins (souhaits).
  const totalBouteilles = elements.reduce((s, x) => s + x.ligne.quantite, 0);
  zoneResume.textContent = estCave
    ? `${pluriel(totalBouteilles, 'bouteille', 'bouteilles')} · ${pluriel(elements.length, 'vin', 'vins')}`
    : pluriel(elements.length, 'vin souhaité', 'vins souhaités');

  if (elements.length === 0) {
    racine.querySelector('.recherche').hidden = true;
    zoneListe.innerHTML = `
      <div class="etat-vide">
        <h2>${estCave ? 'Votre cave est vide' : 'Aucun vin souhaité'}</h2>
        <p>${estCave
          ? 'Ajoutez votre première bouteille pour commencer.'
          : 'Notez ici les vins que vous aimeriez acheter.'}</p>
        <a class="bouton bouton-principal" href="#/ajouter">Ajouter un vin</a>
      </div>`;
    return;
  }

  // Dessine la liste en fonction du filtre et du texte de recherche.
  function dessiner() {
    const mots = normaliser(champ.value).split(/\s+/).filter(Boolean);
    let visibles = elements.filter(({ vin }) => {
      const texte = normaliser([vin.domaine, vin.cuvee, vin.appellation, vin.millesime].join(' '));
      return mots.every((m) => texte.includes(m));
    });
    if (estCave && filtre === 'garde') visibles = visibles.filter((x) => x.statut.phase === 'jeunesse');
    if (estCave && filtre === 'boire') {
      // À boire : tout sauf la jeunesse, du plus urgent au moins urgent.
      visibles = visibles.filter((x) => x.statut.phase !== 'jeunesse')
        .sort((a, b) => URGENCE[a.statut.phase] - URGENCE[b.statut.phase] || parNom(a, b));
    }
    if (visibles.length === 0) {
      zoneListe.innerHTML = `<p class="aucun-resultat">${
        estCave && filtre === 'boire' && !mots.length ? 'Aucun vin à boire pour le moment.'
          : estCave && filtre === 'garde' && !mots.length ? 'Aucun vin en garde pour le moment.'
            : 'Aucun vin ne correspond à cette recherche.'}</p>`;
      return;
    }
    zoneListe.innerHTML = visibles.map(({ vin, ligne, statut }) => `
      <a class="carte" href="#/vin/${vin.id}">
        ${vin.photo instanceof Blob
          ? `<img class="carte-photo" src="${adressePhoto(vin.photo)}" alt="" width="40" height="52">`
          : pastille(vin.couleur)}
        <span class="carte-texte">
          <span class="carte-domaine">${esc(vin.domaine || vin.cuvee)}</span>
          ${vin.domaine && vin.cuvee ? `<span class="carte-cuvee">${esc(vin.cuvee)}</span>` : ''}
          <span class="carte-meta">${esc(appellationMillesime(vin))}</span>
          ${statut ? pastilleStatut(statut.phase, statut.libelle) : ''}
        </span>
        ${estCave ? `<span class="badge-quantite" aria-label="${pluriel(ligne.quantite, 'bouteille', 'bouteilles')}">× ${ligne.quantite}</span>` : ''}
      </a>`).join('');
  }

  function changerFiltre(nouveau) {
    filtre = nouveau;
    racine.querySelectorAll('[data-filtre]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtre === filtre)));
    dessiner();
  }
  racine.querySelectorAll('[data-filtre]').forEach((b) => b.addEventListener('click', () => changerFiltre(b.dataset.filtre)));
  const bandeau = racine.querySelector('#bandeau-urgent');
  if (bandeau) bandeau.addEventListener('click', () => changerFiltre('boire'));

  champ.addEventListener('input', dessiner);
  dessiner();
}
