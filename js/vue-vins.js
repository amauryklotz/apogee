// Écran « Vins » : sous-onglets Historique, Mes vins (par défaut) et Mes envies.
import { listerSouhaits, baseVide } from './db.js';
import { boutonRestaurer, brancherRestaurer } from './restauration.js';
import { caveAvecStatuts } from './statuts.js';
import { vueHistorique } from './vue-historique.js';
import { venaitDUneFiche } from './nav.js';
import { esc, normaliser, vignette, pastilleStatut, pluriel, appellationMillesime, formaterDegre } from './util.js';
import { URGENCE } from './estimation.js';

export const vueMesVins = (racine) => afficher(racine, 'vins');
export const vueEnvies = (racine) => afficher(racine, 'envies');
export const vueHistoriqueVins = (racine) => afficher(racine, 'historique');

// Recherche à préremplir à l'ouverture de Mes vins (depuis les statistiques).
let rechercheInitiale = null;
export function ouvrirListeAvecRecherche(texte) {
  rechercheInitiale = texte;
  filtre = 'tous';
  location.hash = '#/vins';
}

// Filtre et recherche, gardés quand on va sur une fiche puis qu'on revient (sinon remis à zéro).
let filtre = 'tous';
const recherches = { vins: '', envies: '' };
const FILTRES = [['tous', 'Tous'], ['boire', 'À boire'], ['garde', 'En garde']];

const SOUS_ONGLETS = [['historique', 'Historique', '#/vins/historique'], ['vins', 'Mes vins', '#/vins'], ['envies', 'Mes envies', '#/vins/envies']];
const TITRES = { historique: 'Historique', vins: 'Mes vins', envies: 'Mes envies' };

// Contrôle segmenté en haut de l'écran Vins.
const commutateur = (actif) => `<nav class="segments commutateur commutateur-3" aria-label="Sections des vins">
  ${SOUS_ONGLETS.map(([id, libelle, href]) => `<a href="${href}" data-sous-onglet="${id}" ${id === actif ? 'aria-current="page"' : ''}>${libelle}</a>`).join('')}</nav>`;

const entete = (actif) => `<header class="entete entete-accueil">
  <img class="logo" src="./icons/apogee-logo.svg" alt="" width="40" height="32">
  <h1 class="entete-titre">${TITRES[actif]}</h1>
</header>`;

async function afficher(racine, sousOnglet) {
  if (sousOnglet === 'historique') {
    racine.innerHTML = `${entete('historique')}<section class="page">${commutateur('historique')}<div id="zone-historique"></div></section>`;
    await vueHistorique(racine.querySelector('#zone-historique'));
    return;
  }
  const estCave = sousOnglet === 'vins';
  const retour = venaitDUneFiche();
  if (!retour) { filtre = 'tous'; recherches.vins = ''; recherches.envies = ''; }
  if (estCave && rechercheInitiale !== null) { recherches.vins = rechercheInitiale; rechercheInitiale = null; }

  // Statut de chaque vin (cave seulement).
  const elements = estCave ? await caveAvecStatuts() : await listerSouhaits();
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
      <h1 class="entete-titre">${TITRES[sousOnglet]}</h1>
    </header>
    <section class="page">
      ${commutateur(sousOnglet)}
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
  champ.value = recherches[sousOnglet];

  // Résumé : nombre de bouteilles (cave) ou de vins (souhaits).
  const totalBouteilles = elements.reduce((s, x) => s + x.ligne.quantite, 0);
  zoneResume.textContent = estCave
    ? `${pluriel(totalBouteilles, 'bouteille', 'bouteilles')} · ${pluriel(elements.length, 'vin', 'vins')}`
    : pluriel(elements.length, 'envie', 'envies');

  if (elements.length === 0) {
    racine.querySelector('.recherche').hidden = true;
    const vide = estCave && await baseVide(); // réinstallation probable : on propose la restauration
    zoneListe.innerHTML = `
      <div class="etat-vide">
        <h2>${estCave ? 'Votre cave est vide' : 'Aucune envie pour le moment'}</h2>
        <p>${estCave
          ? 'Ajoutez votre première bouteille pour commencer.'
          : 'Notez ici les vins que vous aimeriez acheter.'}</p>
        <a class="bouton bouton-principal" href="#/ajouter">Ajouter un vin</a>
        ${vide ? `<p class="secondaire">Vous avez réinstallé l'app ?</p>${boutonRestaurer()}` : ''}
      </div>`;
    brancherRestaurer(zoneListe);
    return;
  }

  // Dessine la liste en fonction du filtre et du texte de recherche.
  function dessiner() {
    const mots = normaliser(champ.value).split(/\s+/).filter(Boolean);
    let visibles = elements.filter(({ vin }) => {
      const texte = normaliser([vin.domaine, vin.cuvee, vin.appellation, vin.millesime, vin.region, vin.cepages].join(' '));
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
        ${vignette(vin)}
        <span class="carte-texte">
          <span class="carte-domaine">${esc(vin.domaine || vin.cuvee)}</span>
          ${vin.domaine && vin.cuvee ? `<span class="carte-cuvee">${esc(vin.cuvee)}</span>` : ''}
          <span class="carte-meta">${esc([appellationMillesime(vin), formaterDegre(vin.degre)].filter(Boolean).join(' · '))}</span>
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

  champ.addEventListener('input', () => { recherches[sousOnglet] = champ.value; dessiner(); });
  dessiner();
}
