// Écrans « Ma cave » et « Souhaits » : même présentation, la cave ajoute la quantité.
import { listerCave, listerSouhaits } from './db.js';
import { esc, normaliser, pastille, pluriel, appellationMillesime } from './util.js';

export const vueCave = (racine) => afficher(racine, 'cave');
export const vueSouhaits = (racine) => afficher(racine, 'souhaits');

async function afficher(racine, type) {
  const estCave = type === 'cave';
  const elements = estCave ? await listerCave() : await listerSouhaits();

  // Tri par domaine (ou cuvée), puis millésime.
  const nomAffiche = (v) => v.domaine || v.cuvee || '';
  elements.sort((a, b) =>
    nomAffiche(a.vin).localeCompare(nomAffiche(b.vin), 'fr') ||
    (a.vin.millesime || 0) - (b.vin.millesime || 0));

  racine.innerHTML = `
    <header class="entete entete-accueil">
      <img class="logo" src="./icons/apogee-logo.svg" alt="" width="40" height="32">
      <h1 class="entete-titre">${estCave ? 'Apogée' : 'Souhaits'}</h1>
    </header>
    <section class="page">
      <p class="resume" id="resume"></p>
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

  // Dessine la liste en fonction du texte de recherche.
  function dessiner() {
    const mots = normaliser(champ.value).split(/\s+/).filter(Boolean);
    const visibles = elements.filter(({ vin }) => {
      const texte = normaliser([vin.domaine, vin.cuvee, vin.appellation, vin.millesime].join(' '));
      return mots.every((m) => texte.includes(m));
    });
    if (visibles.length === 0) {
      zoneListe.innerHTML = '<p class="aucun-resultat">Aucun vin ne correspond à cette recherche.</p>';
      return;
    }
    zoneListe.innerHTML = visibles.map(({ vin, ligne }) => `
      <a class="carte" href="#/vin/${vin.id}">
        ${pastille(vin.couleur)}
        <span class="carte-texte">
          <span class="carte-domaine">${esc(vin.domaine || vin.cuvee)}</span>
          ${vin.domaine && vin.cuvee ? `<span class="carte-cuvee">${esc(vin.cuvee)}</span>` : ''}
          <span class="carte-meta">${esc(appellationMillesime(vin))}</span>
        </span>
        ${estCave ? `<span class="badge-quantite" aria-label="${pluriel(ligne.quantite, 'bouteille', 'bouteilles')}">× ${ligne.quantite}</span>` : ''}
      </a>`).join('');
  }

  champ.addEventListener('input', dessiner);
  dessiner();
}
