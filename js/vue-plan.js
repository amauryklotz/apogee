// Plan de cave vu de face : étagères, places, placement, déplacement, boire depuis le plan.
import { boireBouteille, baseVide } from './db.js';
import { boutonRestaurer, brancherRestaurer } from './restauration.js';
import { caveAvecStatuts } from './statuts.js';
import {
  listerRangements, listerPositions, bouteillesNonPlacees, placerBouteille, deplacerBouteille,
  retirerPosition, nomEtagere, totalPlaces, facadeDe, estTeteBeche, infoPlace, comptesCulsCols,
  positionsHorsLimites, modifierRangement, etageresDuModele
} from './rangements.js';
import { MODELES_CAVES } from './modeles-caves.js';
import { esc, html, normaliser, pastilleStatut, PASTILLES, COULEURS_STATUT, pluriel } from './util.js';
import { feuille, toast, confirmer } from './ui.js';
import { lireVue, ecrireVue, monterPlan3d, libererPlan3d } from './vue-plan3d.js';

// État du plan, gardé tant que l'app est ouverte.
const etat = { rangementId: null, couleur: 'vin', mode: null, surligne: null };
let ouverture = null; // demande venant d'un autre écran (fiche vin, stats…)

// Prépare l'ouverture du plan depuis un autre écran : { rangementId, surligne (vinId), placer (vinId) }.
export function ouvrirPlan(demande) {
  ouverture = demande;
  location.hash = '#/cave';
}

const nomVin = (vin) => vin.domaine || vin.cuvee || '';

// Côté affiché en tête-bêche (« culs » ou « cols »), mémorisé par rangement.
const cleCote = (id) => `apogee-cote-${id}`;
const lireCote = (id) => (localStorage.getItem(cleCote(id)) === 'cols' ? 'cols' : 'culs');
const cleProjection = (id) => `apogee-projection-masquee-${id}`;
const cleChoixModele = (id) => `apogee-choix-modele-masque-${id}`;
// Modèle du catalogue dont la disposition tête-bêche a été mesurée (Liebherr WK 201-21).
const modeleProjete = () => MODELES_CAVES.find((m) => m.modele.includes('WK 201-21') && m.disposition === 'tetebeche');

// Écran Cave : directement le plan.
export async function vuePlanCave(racine) {
  racine.innerHTML = `
    <header class="entete entete-accueil">
      <img class="logo" src="./icons/apogee-logo.svg" alt="" width="40" height="32">
      <h1 class="entete-titre">Cave</h1>
    </header>
    <section class="page"><div id="zone-plan"></div></section>`;
  await vuePlan(racine.querySelector('#zone-plan'));
}

export async function vuePlan(zone) {
  // Entrée sur l'écran : on applique la demande éventuelle, sinon on repart de zéro.
  if (ouverture) {
    if (ouverture.rangementId) etat.rangementId = ouverture.rangementId;
    etat.surligne = ouverture.surligne || null;
    etat.mode = ouverture.placer ? { type: 'placer', vinId: ouverture.placer } : null;
    ouverture = null;
  } else {
    etat.surligne = null;
    etat.mode = null;
  }
  await dessiner(zone);
}

async function dessiner(zone) {
  libererPlan3d();
  const [elements, rangements, positions] = await Promise.all([caveAvecStatuts(), listerRangements(), listerPositions()]);

  if (rangements.length === 0) {
    const vide = await baseVide();
    zone.innerHTML = `<div class="etat-vide">
      <h2>Aucun rangement</h2>
      <p>Décrivez votre armoire ou vos casiers pour voir vos bouteilles de face.</p>
      <a class="bouton bouton-principal" href="#/rangement/nouveau">Créer un rangement</a>
      ${vide ? `<a class="bouton bouton-principal" href="#/ajouter">Ajouter un vin</a><p class="secondaire">Vous avez réinstallé l'app ?</p>${boutonRestaurer()}` : ''}</div>`;
    brancherRestaurer(zone);
    return;
  }

  let rangement = rangements.find((r) => r.id === etat.rangementId);
  if (!rangement) { rangement = rangements[0]; etat.rangementId = rangement.id; }

  const parVin = new Map(elements.map((x) => [x.vin.id, x]));
  const positionsRangement = positions.filter((p) => p.rangementId === rangement.id);
  const parCase = new Map(positionsRangement.map((p) => [`${p.etagere}:${p.place}`, p]));
  const nonPlacees = await bouteillesNonPlacees(elements, positions);
  const nbNonPlacees = nonPlacees.reduce((s, x) => s + x.nonPlacees, 0);
  const places = totalPlaces(rangement);
  const tb = estTeteBeche(rangement);
  const cote = lireCote(rangement.id);
  const largeurUtile = (zone.clientWidth > 0 ? zone.clientWidth : 340) - 18; // marges intérieures et bordure d'une étagère
  let styleCadre; let colonnesDe;
  const RATIO_PETIT = 0.6;
  let decalage = 0; let largeurTb = 0;
  if (tb) {
    // Cercle actif de 36 à 44 px ; on prend le plus grand qui tient (en comptant le cas le plus large : côté culs).
    const maxPar = Math.max(...rangement.etageres.map((e) => e.parCouche));
    const plusieursCouches = rangement.etageres.some((e) => e.couches > 1);
    const largeurLigne = (d) => {
      const dp = Math.round(d * RATIO_PETIT);
      return Math.ceil(maxPar / 2) * (d + 4) + Math.floor(maxPar / 2) * (dp + 4) + (plusieursCouches ? Math.round((d + dp + 8) / 4) : 0);
    };
    let d = 44;
    while (d > 36 && largeurLigne(d) > largeurUtile) d--;
    const dp = Math.round(d * RATIO_PETIT);
    decalage = plusieursCouches ? Math.round((d + dp + 8) / 4) : 0;
    largeurTb = largeurLigne(d) + 18;
    styleCadre = `--cell:${d + 4}px;--d:${d}px;--cell-p:${dp + 4}px;--d-p:${dp}px;--decalage:${decalage}px;--largeur:${largeurTb}px`;
  } else {
    // Largeur fixe : « facade » bouteilles de front sur toutes les étagères. Les cercles sont dimensionnés pour
    // remplir la largeur (36 à 56 px) ; en dessous de 36 px, le plan défile horizontalement.
    const colonnes = facadeDe(rangement);
    const pas = Math.floor(largeurUtile / colonnes);
    const diametre = Math.min(56, Math.max(36, pas - 4));
    styleCadre = `--facade:${colonnes};--cell:${diametre + 4}px;--d:${diametre}px`;
    // Rangées égales : P places, au plus « facade » par rangée (10 places, facade 7 : 5 + 5).
    colonnesDe = (P) => Math.ceil(P / Math.ceil(P / colonnes));
  }
  // Vue 3D : désactivée pendant un placement ou un déplacement, qui se font de face.
  const vue3d = lireVue() === '3d' && !etat.mode;
  const compteurTb = tb ? comptesCulsCols(rangement) : null;

  // Bandeau de mode (placement ou déplacement).
  let bandeau = '';
  if (etat.mode && etat.mode.type === 'deplacer') {
    bandeau = `<div class="bandeau-mode" role="status"><span>Touchez la nouvelle place</span>
      <button type="button" data-action="fin-mode">Annuler</button></div>`;
  } else if (etat.mode && etat.mode.type === 'placer') {
    const x = parVin.get(etat.mode.vinId);
    const reste = nonPlacees.find((n) => n.vin.id === etat.mode.vinId);
    bandeau = `<div class="bandeau-mode" role="status"><span>Touchez une place vide pour « ${esc(x ? nomVin(x.vin) : '')} »
      (${reste ? pluriel(reste.nonPlacees, 'bouteille à placer', 'bouteilles à placer') : 'tout est placé'})</span>
      <button type="button" data-action="fin-mode">Terminé</button></div>`;
  }

  // Style (couleur du vin ou statut) d'une place occupée.
  const styleOccupee = (vin, x) => {
    if (etat.couleur === 'statut' && x) {
      const c = COULEURS_STATUT[x.statut.phase];
      return `--fond:${c.fond};--bord:${c.bordure}`;
    }
    return `--fond:${PASTILLES[vin.couleur] || PASTILLES.Autre}`;
  };

  // Grand cercle : bouton interactif (grille simple, ou côté actif en tête-bêche).
  const caseGrande = (e, p, extra = '') => {
    const pos = parCase.get(`${e}:${p}`);
    let emplacement = `${nomEtagere(rangement, e)}, place ${p + 1}`;
    if (tb) { const inf = infoPlace(rangement.etageres[e], p); emplacement += `, couche ${inf.couche + 1}, ${inf.orientation}`; }
    if (!pos) {
      return `<button type="button" class="place place-vide${extra}" data-e="${e}" data-p="${p}" aria-label="${esc(emplacement)} : vide"></button>`;
    }
    const x = parVin.get(pos.vinId);
    const vin = x ? x.vin : {};
    const surligne = etat.surligne === pos.vinId ? ' place-surlignee' : '';
    return `<button type="button" class="place place-occupee${surligne}${extra}" style="${styleOccupee(vin, x)}" data-e="${e}" data-p="${p}" data-pos="${pos.id}"
        aria-label="${esc(emplacement)} : ${esc(nomVin(vin))} ${vin.millesime || ''}"></button>`;
  };
  // Petit cercle (côté opposé) : pas un bouton ; le toucher bascule simplement de côté.
  const casePetite = (e, p) => {
    const pos = parCase.get(`${e}:${p}`);
    const x = pos ? parVin.get(pos.vinId) : null;
    const style = pos ? ` style="${styleOccupee(x ? x.vin : {}, x)}"` : '';
    return `<span class="place-petit ${pos ? 'place-petit-occupee' : 'place-petit-vide'}" data-bascule="1" data-e="${e}" data-p="${p}"${style}></span>`;
  };

  // La base de la cave s'affiche toujours après la dernière clayette (les numéros de place ne changent pas).
  const ordre = rangement.etageres.map((etagere, e) => ({ etagere, e })).sort((a, b) => Number(Boolean(a.etagere.base)) - Number(Boolean(b.etagere.base)));
  const lignes = ordre.map(({ etagere, e }) => {
    let contenu;
    if (tb) {
      // Couches de haut en bas : la couche du dessus est dessinée au-dessus.
      const couches = [];
      for (let c = etagere.couches - 1; c >= 0; c--) {
        const cases = Array.from({ length: etagere.parCouche }, (_, i) => {
          const p = c * etagere.parCouche + i;
          const actif = (i % 2 === 0) === (cote === 'culs');
          return actif ? caseGrande(e, p) : casePetite(e, p);
        }).join('');
        couches.push(`<div class="couche${c % 2 === 1 ? ' couche-decalee' : ''}" data-couche="${c}">${cases}</div>`);
      }
      contenu = `<div class="etagere-couches">${couches.join('')}</div>`;
    } else {
      const cases = Array.from({ length: etagere.places }, (_, p) => caseGrande(e, p)).join('');
      contenu = `<div class="etagere-places" style="--colonnes:${colonnesDe(etagere.places)}">${cases}</div>`;
    }
    return `<div class="etagere${tb ? ' etagere-tb' : ''}${etagere.base ? ' etagere-base' : ''}" style="${styleCadre}"><p class="etagere-nom">${esc(nomEtagere(rangement, e))}</p>${contenu}</div>`;
  }).join('');

  // Bandeau de projection : proposé pour un rangement WK 201 encore en grille simple.
  const projete = modeleProjete();
  const proposerProjection = !tb && projete && !localStorage.getItem(cleProjection(rangement.id))
    && (/WK 201/i.test(rangement.nom) || /WK 201-21/i.test(rangement.modeleOrigine || ''));
  const bandeauProjection = proposerProjection
    ? `<div class="bandeau-projection" role="status"><p>Appliquer la disposition tête-bêche mesurée (${projete.parCouche / 2} + ${projete.parCouche / 2} par couche, ${projete.couches} couches)</p>
        <div class="actions"><button type="button" class="bouton bouton-principal" data-action="projection-appliquer">Appliquer</button>
        <button type="button" class="bouton bouton-secondaire" data-action="projection-masquer">Masquer</button></div></div>`
    : '';

  // Bandeau discret : rangement en grille sans modèle du catalogue (et sans le bandeau WK 201 ci-dessus).
  const proposerModele = !tb && !rangement.modeleOrigine && !proposerProjection && !localStorage.getItem(cleChoixModele(rangement.id));
  const bandeauModele = proposerModele
    ? `<div class="bandeau-modele" role="status"><span>Votre cave est dans le catalogue ? <a href="#/rangement/${rangement.id}/modele">Choisir son modèle</a></span>
        <button type="button" class="bandeau-modele-fermer" data-action="modele-masquer" aria-label="Masquer cette suggestion">\u00D7</button></div>`
    : '';

  zone.innerHTML = `
    ${rangements.length > 1 ? `<div class="puces" role="group" aria-label="Rangement affiché">
      ${rangements.map((r) => `<button type="button" data-rangement="${r.id}" aria-pressed="${r.id === rangement.id}">${esc(r.nom)}</button>`).join('')}</div>` : ''}
    <p class="compteur-plan" id="compteur-plan">${rangements.length === 1 ? `<strong>${esc(rangement.nom)}</strong> · ` : ''}${places} places${tb ? ` (${compteurTb.culs} culs · ${compteurTb.cols} cols)` : ''} · ${positionsRangement.length} occupées ·
      ${nbNonPlacees > 0
        ? `<button type="button" class="lien-inline" data-action="non-placees">${pluriel(nbNonPlacees, 'bouteille non placée', 'bouteilles non placées')}</button>`
        : '0 bouteille non placée'}</p>
    <div class="segments segments-vue" role="group" aria-label="Type de vue">
      <button type="button" data-vue="face" aria-pressed="${!vue3d}">Face</button>
      <button type="button" data-vue="3d" aria-pressed="${vue3d}">3D</button>
    </div>
    <div class="segments segments-couleur" role="group" aria-label="Colorer les places">
      <button type="button" data-couleur="vin" aria-pressed="${etat.couleur === 'vin'}">Couleur du vin</button>
      <button type="button" data-couleur="statut" aria-pressed="${etat.couleur === 'statut'}">Statut</button>
    </div>
    ${tb && !vue3d ? `<div class="segments segments-cote" role="group" aria-label="Côté affiché">
      <button type="button" data-cote="culs" aria-pressed="${cote === 'culs'}">Côté culs</button>
      <button type="button" data-cote="cols" aria-pressed="${cote === 'cols'}">Côté cols</button>
    </div>` : ''}
    ${bandeauProjection}
    ${bandeauModele}
    ${bandeau}
    ${vue3d ? '<div id="plan-3d"></div>' : `<div class="plan-defile" id="plan-defile">${lignes}</div>`}
    <p class="secondaire legende-plan">${etat.couleur === 'statut'
      ? ['jeunesse', 'maturite', 'apogee', 'declin', 'passe'].map((ph) => pastilleStatut(ph, { jeunesse: 'En garde', maturite: 'Prêt à boire', apogee: 'À son apogée', declin: 'À boire vite', passe: 'Passé' }[ph])).join(' ')
      : vue3d ? 'Touchez une bouteille pour voir le vin. Glissez pour tourner, pincez pour zoomer.' : (tb ? `Grands cercles : côté ${cote}. Petits cercles : côté opposé, touchez-en un pour changer de côté. Pointillés : place libre.` : 'Touchez une place pour voir la bouteille. Cercle en pointillés : place libre.')}</p>`;

  const redessiner = () => dessiner(zone);

  if (vue3d) {
    const contenant = zone.querySelector('#plan-3d');
    monterPlan3d(contenant, { rangement, positions: positionsRangement, parVin, couleur: etat.couleur, surligne: etat.surligne })
      .then((res) => { if (!res.ok && contenant.isConnected) { ecrireVue('face'); toast(res.message); redessiner(); } });
  }

  zone.onclick = async (e) => {
    if (e.target.closest('[data-bascule]')) { // petit cercle : change de côté
      localStorage.setItem(cleCote(rangement.id), cote === 'culs' ? 'cols' : 'culs');
      return redessiner();
    }
    const bouton = e.target.closest('button');
    if (!bouton || !zone.contains(bouton)) return;
    if (bouton.dataset.rangement) { etat.rangementId = Number(bouton.dataset.rangement); return redessiner(); }
    if (bouton.dataset.vue) { ecrireVue(bouton.dataset.vue); return redessiner(); }
    if (bouton.dataset.couleur) { etat.couleur = bouton.dataset.couleur; return redessiner(); }
    if (bouton.dataset.cote) { localStorage.setItem(cleCote(rangement.id), bouton.dataset.cote); return redessiner(); }
    if (bouton.dataset.action === 'modele-masquer') { localStorage.setItem(cleChoixModele(rangement.id), '1'); return redessiner(); }
    if (bouton.dataset.action === 'projection-masquer') { localStorage.setItem(cleProjection(rangement.id), '1'); return redessiner(); }
    if (bouton.dataset.action === 'projection-appliquer') { await appliquerProjection(rangement); return redessiner(); }
    if (bouton.dataset.action === 'fin-mode') { etat.mode = null; return redessiner(); }
    if (bouton.dataset.action === 'non-placees') {
      const choix = await choisirVin({ titre: 'Bouteilles à placer', liste: nonPlacees });
      if (choix) { etat.mode = { type: 'placer', vinId: choix }; await redessiner(); }
      return;
    }
    if (bouton.classList.contains('place')) {
      await toucherPlace({
        e: Number(bouton.dataset.e), p: Number(bouton.dataset.p), position: bouton.dataset.pos ? Number(bouton.dataset.pos) : null,
        rangement, parVin, positions, nonPlacees, redessiner
      });
    }
  };
}

// Liste filtrable de vins (feuille). Renvoie l'id du vin choisi, ou null.
async function choisirVin({ titre, liste }) {
  let choisi = null;
  const corps = html(`<div class="choix-vins">
    <label class="champ"><span>Filtrer</span><input type="search" name="filtre" autocomplete="off" placeholder="Domaine, cuvée, appellation"></label>
    <div class="liste-vins"></div></div>`);
  const zoneListe = corps.querySelector('.liste-vins');
  const afficher = () => {
    const mots = normaliser(corps.querySelector('[name=filtre]').value).split(/\s+/).filter(Boolean);
    const visibles = liste.filter(({ vin }) => {
      const texte = normaliser([vin.domaine, vin.cuvee, vin.appellation, vin.millesime].join(' '));
      return mots.every((m) => texte.includes(m));
    });
    zoneListe.innerHTML = visibles.length === 0
      ? '<p class="secondaire">Aucun vin ne correspond.</p>'
      : visibles.map(({ vin, nonPlacees }) => `<button type="button" class="choix-vin" data-vin="${vin.id}">
          <span><strong>${esc(nomVin(vin))}</strong> ${vin.cuvee && vin.domaine ? esc(vin.cuvee) : ''}</span>
          <span class="secondaire">${esc([vin.appellation, vin.millesime || 'Non millésimé'].filter(Boolean).join(' · '))} · ${pluriel(nonPlacees, 'à placer', 'à placer')}</span>
        </button>`).join('');
  };
  corps.addEventListener('input', afficher);
  corps.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-vin]');
    if (!b) return;
    choisi = Number(b.dataset.vin);
    corps.closest('dialog').close();
  });
  afficher();
  await feuille({ titre, corps, boutons: [{ id: 'non', libelle: 'Fermer' }] });
  return choisi;
}

async function toucherPlace({ e, p, position, rangement, parVin, positions, nonPlacees, redessiner }) {
  const mode = etat.mode;

  // Mode « Déplacer » : place vide = déplacement, place occupée = échange.
  if (mode && mode.type === 'deplacer') {
    try {
      await deplacerBouteille(mode.positionId, rangement.id, e, p);
      toast(position && position !== mode.positionId ? 'Bouteilles échangées' : 'Bouteille déplacée');
    } catch (erreur) { toast(erreur.message); }
    etat.mode = null;
    return redessiner();
  }

  // Mode « Placer » : chaque place vide reçoit une bouteille.
  if (mode && mode.type === 'placer') {
    if (position) { toast('Cette place est occupée'); return; }
    try {
      await placerBouteille(mode.vinId, rangement.id, e, p);
    } catch (erreur) { toast(erreur.message); }
    const restant = (await bouteillesNonPlacees((await caveAvecStatuts()), await listerPositions())).find((n) => n.vin.id === mode.vinId);
    if (!restant) { etat.mode = null; toast('Toutes les bouteilles sont placées'); }
    return redessiner();
  }

  // Place vide : choisir la bouteille à y mettre.
  if (!position) {
    if (nonPlacees.length === 0) {
      await feuille({ titre: 'Placer une bouteille ici', message: 'Toutes vos bouteilles sont déjà placées.', boutons: [{ id: 'ok', libelle: 'OK', style: 'principal' }] });
      return;
    }
    const vinId = await choisirVin({ titre: 'Placer une bouteille ici', liste: nonPlacees });
    if (!vinId) return;
    try { await placerBouteille(vinId, rangement.id, e, p); toast('Bouteille placée'); } catch (erreur) { toast(erreur.message); }
    return redessiner();
  }

  // Place occupée : fiche rapide.
  const pos = positions.find((x) => x.id === position);
  const x = parVin.get(pos.vinId);
  if (!x) return;
  const corps = html(`<div class="resume-vin"><p>${esc(x.vin.cuvee && x.vin.domaine ? x.vin.cuvee : '')}</p>
    <p class="secondaire">${esc([x.vin.appellation, x.vin.millesime || 'Non millésimé'].filter(Boolean).join(' · '))}</p>
    <p>${pastilleStatut(x.statut.phase, x.statut.libelle)}</p></div>`);
  const choix = await feuille({
    titre: nomVin(x.vin), message: `${rangement.nom} · ${nomEtagere(rangement, e)} · Place ${p + 1}`, corps,
    boutons: [
      { id: 'fiche', libelle: 'Voir la fiche', style: 'principal' },
      { id: 'deplacer', libelle: 'Déplacer', style: 'secondaire' },
      { id: 'boire', libelle: 'Boire cette bouteille', style: 'secondaire' },
      { id: 'retirer', libelle: "Retirer de l'emplacement", style: 'secondaire' },
      { id: 'fermer', libelle: 'Fermer', style: 'secondaire' }
    ]
  });
  if (choix === 'fiche') { location.hash = `#/vin/${x.vin.id}`; return; }
  if (choix === 'deplacer') { etat.mode = { type: 'deplacer', positionId: pos.id }; return redessiner(); }
  if (choix === 'retirer') { await retirerPosition(pos.id); toast("Bouteille retirée de l'emplacement"); return redessiner(); }
  if (choix === 'boire') {
    await boireBouteille(x.vin.id, '', { positionId: pos.id });
    toast('Bonne dégustation !');
    return redessiner();
  }
}

// Applique la disposition tête-bêche projetée du catalogue à un rangement en grille (après confirmation).
async function appliquerProjection(rangement) {
  const modele = modeleProjete();
  const generees = etageresDuModele(modele).etageres;
  const etageres = generees.map((e, i) => ({ ...e, nom: (rangement.etageres[i] && rangement.etageres[i].nom) || '' }));
  const hors = await positionsHorsLimites(rangement.id, etageres);
  const total = etageres.reduce((s, e) => s + e.places, 0);
  const ok = await confirmer({
    titre: 'Appliquer la disposition tête-bêche ?',
    message: `${etageres.filter((x) => !x.base).length} étagères de ${modele.couches} couches de ${modele.parCouche} bouteilles${modele.base ? ` et une base (${modele.base.couches} couches de ${modele.base.parCouche})` : ''} (${total} places). `
      + (hors.length ? `${pluriel(hors.length, 'bouteille deviendrait non placée', 'bouteilles deviendraient non placées')}.` : 'Aucune bouteille ne serait déplacée.'),
    libelleOk: 'Appliquer'
  });
  if (!ok) return;
  await modifierRangement(rangement.id, {
    nom: rangement.nom, type: rangement.type, etageres, facade: undefined, disposition: 'tetebeche',
    modeleOrigine: rangement.modeleOrigine || `${modele.marque} ${modele.modele}`
  });
  toast('Disposition tête-bêche appliquée');
}
