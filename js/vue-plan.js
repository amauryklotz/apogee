// Plan de cave vu de face : étagères, places, placement, déplacement, boire depuis le plan.
import { boireBouteille } from './db.js';
import { caveAvecStatuts } from './statuts.js';
import {
  listerRangements, listerPositions, bouteillesNonPlacees, placerBouteille, deplacerBouteille,
  retirerPosition, nomEtagere, totalPlaces, facadeDe
} from './rangements.js';
import { esc, html, normaliser, pastilleStatut, PASTILLES, COULEURS_STATUT, pluriel } from './util.js';
import { feuille, toast } from './ui.js';

// État du plan, gardé tant que l'app est ouverte.
const etat = { rangementId: null, couleur: 'vin', mode: null, surligne: null };
let ouverture = null; // demande venant d'un autre écran (fiche vin, stats…)

// Prépare l'ouverture du plan depuis un autre écran : { rangementId, surligne (vinId), placer (vinId) }.
export function ouvrirPlan(demande) {
  ouverture = demande;
  location.hash = '#/cave/plan';
}

const nomVin = (vin) => vin.domaine || vin.cuvee || '';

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
  const [elements, rangements, positions] = await Promise.all([caveAvecStatuts(), listerRangements(), listerPositions()]);

  if (rangements.length === 0) {
    zone.innerHTML = `<div class="etat-vide">
      <h2>Aucun rangement</h2>
      <p>Décrivez votre armoire ou vos casiers pour voir vos bouteilles de face.</p>
      <a class="bouton bouton-principal" href="#/rangement/nouveau">Créer un rangement</a></div>`;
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
  // Largeur fixe : « facade » bouteilles de front sur toutes les étagères. Les cercles sont dimensionnés pour
  // remplir la largeur (36 à 56 px) ; en dessous de 36 px, le plan défile horizontalement.
  const colonnes = facadeDe(rangement);
  const largeurUtile = zone.clientWidth - 18; // marges intérieures et bordure d'une étagère
  const pas = Math.floor((largeurUtile > 0 ? largeurUtile : 322) / colonnes);
  const diametre = Math.min(56, Math.max(36, pas - 4));
  const cellule = diametre + 4;
  const styleCadre = `--facade:${colonnes};--cell:${cellule}px;--d:${diametre}px`;
  // Rangées égales : P places, au plus « facade » par rangée (10 places, facade 7 : 5 + 5).
  const colonnesDe = (P) => Math.ceil(P / Math.ceil(P / colonnes));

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

  const lignes = rangement.etageres.map((etagere, e) => {
    const cases = Array.from({ length: etagere.places }, (_, p) => {
      const pos = parCase.get(`${e}:${p}`);
      const emplacement = `${nomEtagere(rangement, e)}, place ${p + 1}`;
      if (!pos) {
        return `<button type="button" class="place place-vide" data-e="${e}" data-p="${p}" aria-label="${esc(emplacement)} : vide"></button>`;
      }
      const x = parVin.get(pos.vinId);
      const vin = x ? x.vin : {};
      let style;
      if (etat.couleur === 'statut' && x) {
        const c = COULEURS_STATUT[x.statut.phase];
        style = `--fond:${c.fond};--bord:${c.bordure}`;
      } else {
        style = `--fond:${PASTILLES[vin.couleur] || PASTILLES.Autre}`;
      }
      const surligne = etat.surligne === pos.vinId ? ' place-surlignee' : '';
      return `<button type="button" class="place place-occupee${surligne}" style="${style}" data-e="${e}" data-p="${p}" data-pos="${pos.id}"
        aria-label="${esc(emplacement)} : ${esc(nomVin(vin))} ${vin.millesime || ''}"></button>`;
    }).join('');
    return `<div class="etagere" style="${styleCadre}"><p class="etagere-nom">${esc(nomEtagere(rangement, e))}</p><div class="etagere-places" style="--colonnes:${colonnesDe(rangement.etageres[e].places)}">${cases}</div></div>`;
  }).join('');

  zone.innerHTML = `
    ${rangements.length > 1 ? `<div class="puces" role="group" aria-label="Rangement affiché">
      ${rangements.map((r) => `<button type="button" data-rangement="${r.id}" aria-pressed="${r.id === rangement.id}">${esc(r.nom)}</button>`).join('')}</div>` : ''}
    <p class="compteur-plan" id="compteur-plan">${rangements.length === 1 ? `<strong>${esc(rangement.nom)}</strong> · ` : ''}${places} places · ${positionsRangement.length} occupées ·
      ${nbNonPlacees > 0
        ? `<button type="button" class="lien-inline" data-action="non-placees">${pluriel(nbNonPlacees, 'bouteille non placée', 'bouteilles non placées')}</button>`
        : '0 bouteille non placée'}</p>
    <div class="segments segments-couleur" role="group" aria-label="Colorer les places">
      <button type="button" data-couleur="vin" aria-pressed="${etat.couleur === 'vin'}">Couleur du vin</button>
      <button type="button" data-couleur="statut" aria-pressed="${etat.couleur === 'statut'}">Statut</button>
    </div>
    ${bandeau}
    <div class="plan-defile" id="plan-defile">${lignes}</div>
    <p class="secondaire legende-plan">${etat.couleur === 'statut'
      ? ['jeunesse', 'maturite', 'apogee', 'declin', 'passe'].map((ph) => pastilleStatut(ph, { jeunesse: 'En garde', maturite: 'Prêt à boire', apogee: 'À son apogée', declin: 'À boire vite', passe: 'Passé' }[ph])).join(' ')
      : 'Touchez une place pour voir la bouteille. Cercle en pointillés : place libre.'}</p>`;

  const redessiner = () => dessiner(zone);

  zone.onclick = async (e) => {
    const bouton = e.target.closest('button');
    if (!bouton || !zone.contains(bouton)) return;
    if (bouton.dataset.rangement) { etat.rangementId = Number(bouton.dataset.rangement); return redessiner(); }
    if (bouton.dataset.couleur) { etat.couleur = bouton.dataset.couleur; return redessiner(); }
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
