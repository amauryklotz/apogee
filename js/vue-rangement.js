// Écran « Rangement » : création et modification (nom, type, étagères), avec catalogue de modèles.
import { db, nettoyerRangement } from './db.js';
import {
  TYPES_RANGEMENT, MAX_ETAGERES, MAX_PLACES, MAX_FACADE, MIN_PAR_COUCHE, MAX_PAR_COUCHE, MAX_COUCHES, comptesCulsCols, facadeDe, facadeParDefaut, creerRangement, modifierRangement, supprimerRangement,
  positionsHorsLimites, nomEtagere, listerMarques, listerModeles, etageresDuModele, typeRangementDuModele
} from './rangements.js';
import { esc, html } from './util.js';
import { entete, feuille, confirmer, toast } from './ui.js';

const PAR_COUCHE_DEFAUT = 8;
const COUCHES_DEFAUT = 3;

const entier = (texte, min, max) => {
  const t = String(texte).trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
};

export async function vueRangement(racine, id = null) {
  const modification = id !== null;
  let rangement = { nom: '', type: 'armoire', etageres: Array.from({ length: 6 }, () => ({ nom: '', places: 8 })) };
  if (modification) {
    const existant = await db.rangements.get(id);
    if (!existant) { location.hash = '#/reglages'; return; }
    rangement = nettoyerRangement(existant);
  }
  // Copie de travail des étagères.
  let disposition = rangement.disposition === 'tetebeche' ? 'tetebeche' : 'grille';
  let etageres = rangement.etageres.map((e) => (disposition === 'tetebeche'
    ? { nom: e.nom || '', parCouche: e.parCouche || e.places, couches: e.couches || 1, places: (e.parCouche || e.places) * (e.couches || 1) }
    : { nom: e.nom || '', places: e.places }));
  let modeleChoisi = null; // entrée du catalogue (pour l'info sous les listes)
  let estimee = false;
  const facadeDepart = modification ? facadeDe(rangement) : facadeParDefaut(etageres);

  const marques = listerMarques();
  racine.innerHTML = `
    ${entete({ titre: modification ? 'Modifier le rangement' : 'Nouveau rangement', retour: '#/reglages' })}
    <form class="page formulaire" novalidate>
      <div class="catalogue">
        <label class="champ"><span>Marque</span>
          <select name="marque"><option value="">Personnalisé</option>
            ${marques.map((m) => `<option>${esc(m)}</option>`).join('')}</select></label>
        <label class="champ" id="champ-modele" hidden><span>Modèle</span>
          <select name="modele"></select></label>
        <div id="info-modele" class="info-modele" hidden></div>
      </div>
      <label class="champ"><span>Nom</span>
        <input type="text" name="nom" value="${esc(rangement.nom)}" placeholder="ex. Armoire du cellier" autocomplete="off" autocapitalize="sentences"></label>
      <label class="champ"><span>Type</span>
        <select name="type">${TYPES_RANGEMENT.map(([v, l]) => `<option value="${v}" ${v === rangement.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="champ"><span>Disposition</span>
        <select name="disposition">
          <option value="grille" ${disposition === 'grille' ? 'selected' : ''}>Grille simple</option>
          <option value="tetebeche" ${disposition === 'tetebeche' ? 'selected' : ''}>Tête-bêche</option>
        </select></label>
      <div class="champ-double">
        <label class="champ"><span>Étagères (1 à ${MAX_ETAGERES})</span>
          <input type="text" name="nb" inputmode="numeric" maxlength="2" autocomplete="off"></label>
        <label class="champ" id="champ-places"><span>Bouteilles par étagère (1 à ${MAX_PLACES})</span>
          <input type="text" name="places" inputmode="numeric" maxlength="2" autocomplete="off"></label>
      </div>
      <div class="champ-double" id="champs-tb" hidden>
        <label class="champ"><span>Bouteilles par couche (culs + cols), ${MIN_PAR_COUCHE} à ${MAX_PAR_COUCHE}</span>
          <input type="text" name="parCouche" inputmode="numeric" maxlength="2" autocomplete="off"></label>
        <label class="champ"><span>Couches superposées (1 à ${MAX_COUCHES})</span>
          <input type="text" name="couches" inputmode="numeric" maxlength="1" autocomplete="off"></label>
      </div>
      <p class="secondaire" id="aide-tb" hidden>Une bouteille sur deux montre son cul vers l'avant, les autres montrent leur col. Un nombre pair par couche est conseillé.</p>
      <p class="secondaire" id="total-places"></p>
      <div id="bloc-facade">
      <label class="champ"><span>Bouteilles de front (largeur), 1 à ${MAX_FACADE}</span>
        <input type="text" name="facade" inputmode="numeric" maxlength="2" autocomplete="off" value="${facadeDepart}"></label>
      <p class="secondaire">Nombre maximum de bouteilles côte à côte sur une rangée. Les bouteilles d'une étagère sont réparties en rangées égales.</p>
      </div>
      <button type="button" class="lien-discret" id="bouton-perso" aria-expanded="false">Personnaliser étagère par étagère</button>
      <div id="perso" class="perso" hidden></div>
      <p class="erreur" role="alert" id="erreur"></p>
      <button type="submit" class="bouton bouton-principal">${modification ? 'Enregistrer' : 'Créer le rangement'}</button>
      ${modification ? '<button type="button" class="bouton bouton-danger-discret" id="supprimer">Supprimer ce rangement</button>' : ''}
    </form>`;

  const form = racine.querySelector('form');
  const zonePerso = racine.querySelector('#perso');
  const zoneErreur = racine.querySelector('#erreur');

  const tb = () => disposition === 'tetebeche';
  const uniforme = (cle) => (etageres.every((e) => e[cle] === etageres[0][cle]) ? etageres[0][cle] : '');
  const texteTotal = () => {
    const total = etageres.reduce((s, e) => s + e.places, 0);
    let t = `Total : ${total} places sur ${etageres.length} étagères.`;
    if (tb()) { const c = comptesCulsCols({ etageres }); t = `Total : ${total} places (${c.culs} culs · ${c.cols} cols) sur ${etageres.length} étagères.`; }
    return t;
  };
  // Affiche les champs de la disposition choisie.
  function majDisposition() {
    racine.querySelector('#champ-places').hidden = tb();
    racine.querySelector('#champs-tb').hidden = !tb();
    racine.querySelector('#aide-tb').hidden = !tb();
    racine.querySelector('#bloc-facade').hidden = tb();
  }

  // Met à jour les champs « nombre » d'après la liste des étagères.
  function majChamps() {
    form.elements.nb.value = etageres.length;
    const toutesEgales = etageres.every((e) => e.places === etageres[0].places);
    form.elements.places.value = toutesEgales ? etageres[0].places : '';
    form.elements.places.placeholder = toutesEgales ? '' : 'variable';
    if (tb()) {
      form.elements.parCouche.value = uniforme('parCouche');
      form.elements.parCouche.placeholder = uniforme('parCouche') === '' ? 'variable' : '';
      form.elements.couches.value = uniforme('couches');
      form.elements.couches.placeholder = uniforme('couches') === '' ? 'variable' : '';
    }
    racine.querySelector('#total-places').textContent = texteTotal();
  }

  const stepper = (i, champ, libelle, valeur) => `<div class="quantite">
          <button type="button" aria-label="Moins de ${libelle}, étagère ${i + 1}" data-pas="-1" data-champ="${champ}">−</button>
          <output aria-live="polite" data-sortie="${champ}">${valeur}</output>
          <button type="button" aria-label="Plus de ${libelle}, étagère ${i + 1}" data-pas="1" data-champ="${champ}">+</button>
        </div>`;
  function dessinerPerso() {
    zonePerso.innerHTML = etageres.map((e, i) => `
      <div class="perso-ligne" data-i="${i}">
        <input type="text" class="perso-nom" value="${esc(e.nom)}" placeholder="Étagère ${i + 1}" aria-label="Nom de l'étagère ${i + 1}" autocomplete="off">
        ${tb()
          ? `<span class="perso-etiquette secondaire">Par couche</span>${stepper(i, 'parCouche', 'bouteilles par couche', e.parCouche)}
             <span class="perso-etiquette secondaire">Couches</span>${stepper(i, 'couches', 'couches', e.couches)}`
          : stepper(i, 'places', 'places', e.places)}
      </div>`).join('');
  }

  majDisposition();
  majChamps();
  dessinerPerso();

  // Champs « nombre » : reconstruit la liste des étagères.
  form.elements.nb.addEventListener('input', () => {
    const n = entier(form.elements.nb.value, 1, MAX_ETAGERES);
    if (n === null) return;
    const modele = etageres.length ? etageres[etageres.length - 1] : { places: 8 };
    etageres = Array.from({ length: n }, (_, i) => etageres[i] || { ...modele, nom: '' });
    majChamps(); dessinerPerso();
  });
  form.elements.places.addEventListener('input', () => {
    const n = entier(form.elements.places.value, 1, MAX_PLACES);
    if (n === null) return;
    etageres = etageres.map((e) => ({ ...e, places: n }));
    racine.querySelector('#total-places').textContent = texteTotal();
    dessinerPerso();
  });
  // Tête-bêche : bouteilles par couche et couches, identiques pour toutes les étagères.
  const recalculer = (e) => { e.places = e.parCouche * e.couches; };
  form.elements.parCouche.addEventListener('input', () => {
    const n = entier(form.elements.parCouche.value, MIN_PAR_COUCHE, MAX_PAR_COUCHE);
    if (n === null) return;
    etageres.forEach((e) => { e.parCouche = n; recalculer(e); });
    racine.querySelector('#total-places').textContent = texteTotal(); dessinerPerso();
  });
  form.elements.couches.addEventListener('input', () => {
    const n = entier(form.elements.couches.value, 1, MAX_COUCHES);
    if (n === null) return;
    etageres.forEach((e) => { e.couches = n; recalculer(e); });
    racine.querySelector('#total-places').textContent = texteTotal(); dessinerPerso();
  });
  // Changement de disposition : on garde le nombre de bouteilles autant que possible.
  form.elements.disposition.addEventListener('change', () => {
    disposition = form.elements.disposition.value;
    if (tb()) {
      // Valeurs par défaut : 8 bouteilles par couche, 3 couches.
      etageres = etageres.map((e) => ({ nom: e.nom, parCouche: PAR_COUCHE_DEFAUT, couches: COUCHES_DEFAUT, places: PAR_COUCHE_DEFAUT * COUCHES_DEFAUT }));
    } else {
      etageres = etageres.map((e) => ({ nom: e.nom, places: Math.min(MAX_PLACES, e.places) }));
    }
    majDisposition(); majChamps(); dessinerPerso();
  });

  // Personnalisation étagère par étagère.
  const boutonPerso = racine.querySelector('#bouton-perso');
  const basculerPerso = (ouvert) => { zonePerso.hidden = !ouvert; boutonPerso.setAttribute('aria-expanded', String(ouvert)); };
  boutonPerso.addEventListener('click', () => basculerPerso(zonePerso.hidden));
  zonePerso.addEventListener('click', (e) => {
    const bouton = e.target.closest('button[data-pas]');
    if (!bouton) return;
    const i = Number(bouton.closest('[data-i]').dataset.i);
    const champ = bouton.dataset.champ || 'places';
    const bornes = { places: [1, MAX_PLACES], parCouche: [MIN_PAR_COUCHE, MAX_PAR_COUCHE], couches: [1, MAX_COUCHES] }[champ];
    etageres[i][champ] = Math.min(bornes[1], Math.max(bornes[0], etageres[i][champ] + Number(bouton.dataset.pas)));
    if (tb()) recalculer(etageres[i]);
    bouton.closest('.quantite').querySelector('output').textContent = etageres[i][champ];
    majChamps();
  });
  zonePerso.addEventListener('input', (e) => {
    if (e.target.classList.contains('perso-nom')) etageres[Number(e.target.closest('[data-i]').dataset.i)].nom = e.target.value;
  });

  /* ---------- Catalogue de modèles ---------- */
  const choixMarque = form.elements.marque;
  const choixModele = form.elements.modele;
  const champModele = racine.querySelector('#champ-modele');
  const zoneInfo = racine.querySelector('#info-modele');

  function afficherInfo() {
    if (!modeleChoisi) { zoneInfo.hidden = true; return; }
    const m = modeleChoisi;
    const nb = etageresDuModele(m).etageres.length;
    zoneInfo.hidden = false;
    zoneInfo.innerHTML = `
      <p><strong>Capacité fabricant : ${m.capacite} bouteilles · ${nb} ${nb > 1 ? 'étagères' : 'étagère'}</strong></p>
      ${Number.isFinite(m.largeurCm) ? `<p class="secondaire">Largeur : ${esc(m.largeurCm)} cm</p>` : ''}
      ${m.note ? `<p class="secondaire note-modele">${esc(m.note)}</p>` : ''}
      <p class="secondaire">Configuration d'après la fiche du fabricant${m.source && /^https?:\/\//.test(m.source)
        ? ` · <a href="${esc(m.source)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}</p>
      ${estimee ? '<p class="secondaire">Répartition par étagère estimée, à ajuster</p>' : ''}`;
  }

  choixMarque.addEventListener('change', () => {
    const marque = choixMarque.value;
    modeleChoisi = null; estimee = false;
    if (!marque) { // Personnalisé : on garde ce qui est saisi
      champModele.hidden = true; choixModele.innerHTML = '';
      afficherInfo();
      return;
    }
    champModele.hidden = false;
    choixModele.innerHTML = '<option value="">Choisir un modèle</option>'
      + listerModeles(marque).map((m, i) => `<option value="${i}">${esc(m.modele)}</option>`).join('');
    afficherInfo();
  });

  choixModele.addEventListener('change', () => {
    const m = choixModele.value === '' ? null : listerModeles(choixMarque.value)[Number(choixModele.value)];
    modeleChoisi = m || null;
    if (!m) { afficherInfo(); return; }
    const resultat = etageresDuModele(m);
    etageres = resultat.etageres.map((e) => ({ ...e }));
    estimee = resultat.estimee;
    disposition = resultat.disposition;
    form.elements.disposition.value = disposition;
    majDisposition();
    form.elements.nom.value = `${m.marque} ${m.modele}`;
    form.elements.type.value = typeRangementDuModele(m);
    zoneErreur.textContent = '';
    if (!tb()) form.elements.facade.value = facadeParDefaut(etageres); // recalculé au choix d'un modèle seulement
    majChamps(); dessinerPerso(); afficherInfo();
    // Répartition inégale : on montre directement le détail.
    basculerPerso(!etageres.every((e) => e.places === etageres[0].places));
    if (tb()) basculerPerso(false);
  });

  /* ---------- Enregistrement ---------- */
  function lire() {
    const nom = form.elements.nom.value.trim();
    if (!nom) return { erreur: 'Donnez un nom au rangement.' };
    if (etageres.length < 1 || etageres.length > MAX_ETAGERES) return { erreur: `Le nombre d'étagères doit être entre 1 et ${MAX_ETAGERES}.` };
    const modeleOrigine = modeleChoisi ? `${modeleChoisi.marque} ${modeleChoisi.modele}` : (modification ? rangement.modeleOrigine : undefined);
    if (tb()) {
      if (etageres.some((e) => !Number.isInteger(e.parCouche) || e.parCouche < MIN_PAR_COUCHE || e.parCouche > MAX_PAR_COUCHE)) {
        return { erreur: `Le nombre de bouteilles par couche doit être entre ${MIN_PAR_COUCHE} et ${MAX_PAR_COUCHE}.` };
      }
      if (etageres.some((e) => !Number.isInteger(e.couches) || e.couches < 1 || e.couches > MAX_COUCHES)) {
        return { erreur: `Le nombre de couches doit être entre 1 et ${MAX_COUCHES}.` };
      }
      return { champs: { nom, type: form.elements.type.value, disposition: 'tetebeche', facade: undefined, modeleOrigine,
        etageres: etageres.map((e) => ({ nom: e.nom.trim(), parCouche: e.parCouche, couches: e.couches, places: e.parCouche * e.couches })) } };
    }
    if (etageres.some((e) => !Number.isInteger(e.places) || e.places < 1 || e.places > MAX_PLACES)) {
      return { erreur: `Chaque étagère doit avoir entre 1 et ${MAX_PLACES} places.` };
    }
    const facade = form.elements.facade.value.trim() === '' ? facadeParDefaut(etageres) : entier(form.elements.facade.value, 1, MAX_FACADE);
    if (facade === null) return { erreur: `Les bouteilles de front doivent être entre 1 et ${MAX_FACADE}.` };
    return { champs: { nom, type: form.elements.type.value, disposition: 'grille', facade, modeleOrigine, etageres: etageres.map((e) => ({ nom: e.nom.trim(), places: e.places })) } };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    zoneErreur.textContent = '';
    const { champs, erreur } = lire();
    if (erreur) { zoneErreur.textContent = erreur; return; }

    if (modification) {
      // Les bouteilles qui ne rentrent plus deviennent « non placées » : on demande confirmation.
      const hors = await positionsHorsLimites(id, champs.etageres);
      if (hors.length) {
        const vins = await db.vins.bulkGet(hors.map((p) => p.vinId));
        const liste = html(`<ul class="liste-simple">${hors.map((p, i) => `<li>${esc(vins[i] ? (vins[i].domaine || vins[i].cuvee) : '?')}
          ${vins[i] && vins[i].millesime ? vins[i].millesime : ''} · ${esc(nomEtagere(rangement, p.etagere))}, place ${p.place + 1}</li>`).join('')}</ul>`);
        const choix = await feuille({
          titre: 'Bouteilles non placées',
          message: `${hors.length > 1 ? `${hors.length} bouteilles ne rentrent` : '1 bouteille ne rentre'} plus dans ce rangement et deviendr${hors.length > 1 ? 'ont' : 'a'} « non placée${hors.length > 1 ? 's' : ''} » :`,
          corps: liste,
          boutons: [{ id: 'ok', libelle: 'Enregistrer', style: 'principal' }, { id: 'non', libelle: 'Annuler' }]
        });
        if (choix !== 'ok') return;
      }
      await modifierRangement(id, champs);
      toast('Rangement enregistré');
    } else {
      await creerRangement(champs);
      toast('Rangement créé');
    }
    location.hash = '#/reglages';
  });

  const boutonSupprimer = racine.querySelector('#supprimer');
  if (boutonSupprimer) {
    boutonSupprimer.addEventListener('click', async () => {
      const n = await db.positions.where('rangementId').equals(id).count();
      const ok = await confirmer({
        titre: 'Supprimer ce rangement ?',
        message: n ? `Les ${n} bouteilles placées dedans deviendront « non placées ». Les vins restent en cave.` : 'Le rangement sera supprimé. Les vins restent en cave.',
        libelleOk: 'Supprimer', danger: true
      });
      if (!ok) return;
      await supprimerRangement(id);
      toast('Rangement supprimé');
      location.hash = '#/reglages';
    });
  }
}
