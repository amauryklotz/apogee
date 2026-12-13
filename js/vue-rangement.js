// Écran « Rangement » : création et modification (nom, type, étagères), avec catalogue de modèles.
import { db, nettoyerRangement } from './db.js';
import {
  TYPES_RANGEMENT, MAX_ETAGERES, MAX_PLACES, MAX_FACADE, facadeDe, facadeParDefaut, creerRangement, modifierRangement, supprimerRangement,
  positionsHorsLimites, nomEtagere, listerMarques, listerModeles, etageresDuModele, typeRangementDuModele
} from './rangements.js';
import { esc, html } from './util.js';
import { entete, feuille, confirmer, toast } from './ui.js';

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
  let etageres = rangement.etageres.map((e) => ({ nom: e.nom || '', places: e.places }));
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
      <div class="champ-double">
        <label class="champ"><span>Étagères (1 à ${MAX_ETAGERES})</span>
          <input type="text" name="nb" inputmode="numeric" maxlength="2" autocomplete="off"></label>
        <label class="champ"><span>Bouteilles par étagère (1 à ${MAX_PLACES})</span>
          <input type="text" name="places" inputmode="numeric" maxlength="2" autocomplete="off"></label>
      </div>
      <p class="secondaire" id="total-places"></p>
      <label class="champ"><span>Bouteilles de front (largeur), 1 à ${MAX_FACADE}</span>
        <input type="text" name="facade" inputmode="numeric" maxlength="2" autocomplete="off" value="${facadeDepart}"></label>
      <p class="secondaire">Nombre de bouteilles côte à côte sur une rangée : toutes les étagères ont la même largeur. Avec moins de bouteilles par étagère, le plan montre moins de rangées, pas des rangées plus courtes.</p>
      <button type="button" class="lien-discret" id="bouton-perso" aria-expanded="false">Personnaliser étagère par étagère</button>
      <div id="perso" class="perso" hidden></div>
      <p class="erreur" role="alert" id="erreur"></p>
      <button type="submit" class="bouton bouton-principal">${modification ? 'Enregistrer' : 'Créer le rangement'}</button>
      ${modification ? '<button type="button" class="bouton bouton-danger-discret" id="supprimer">Supprimer ce rangement</button>' : ''}
    </form>`;

  const form = racine.querySelector('form');
  const zonePerso = racine.querySelector('#perso');
  const zoneErreur = racine.querySelector('#erreur');

  // Met à jour les deux champs « nombre » d'après la liste des étagères.
  function majChamps() {
    form.elements.nb.value = etageres.length;
    const toutesEgales = etageres.every((e) => e.places === etageres[0].places);
    form.elements.places.value = toutesEgales ? etageres[0].places : '';
    form.elements.places.placeholder = toutesEgales ? '' : 'variable';
    racine.querySelector('#total-places').textContent =
      `Total : ${etageres.reduce((s, e) => s + e.places, 0)} places sur ${etageres.length} étagères.`;
  }

  function dessinerPerso() {
    zonePerso.innerHTML = etageres.map((e, i) => `
      <div class="perso-ligne" data-i="${i}">
        <input type="text" class="perso-nom" value="${esc(e.nom)}" placeholder="Étagère ${i + 1}" aria-label="Nom de l'étagère ${i + 1}" autocomplete="off">
        <div class="quantite">
          <button type="button" aria-label="Moins de places, étagère ${i + 1}" data-pas="-1">−</button>
          <output aria-live="polite">${e.places}</output>
          <button type="button" aria-label="Plus de places, étagère ${i + 1}" data-pas="1">+</button>
        </div>
      </div>`).join('');
  }

  majChamps();
  dessinerPerso();

  // Champs « nombre » : reconstruit la liste des étagères.
  form.elements.nb.addEventListener('input', () => {
    const n = entier(form.elements.nb.value, 1, MAX_ETAGERES);
    if (n === null) return;
    const modele = etageres.length ? etageres[etageres.length - 1].places : 8;
    etageres = Array.from({ length: n }, (_, i) => etageres[i] || { nom: '', places: modele });
    majChamps(); dessinerPerso();
  });
  form.elements.places.addEventListener('input', () => {
    const n = entier(form.elements.places.value, 1, MAX_PLACES);
    if (n === null) return;
    etageres = etageres.map((e) => ({ ...e, places: n }));
    racine.querySelector('#total-places').textContent =
      `Total : ${etageres.reduce((s, e) => s + e.places, 0)} places sur ${etageres.length} étagères.`;
    dessinerPerso();
  });

  // Personnalisation étagère par étagère.
  const boutonPerso = racine.querySelector('#bouton-perso');
  const basculerPerso = (ouvert) => { zonePerso.hidden = !ouvert; boutonPerso.setAttribute('aria-expanded', String(ouvert)); };
  boutonPerso.addEventListener('click', () => basculerPerso(zonePerso.hidden));
  zonePerso.addEventListener('click', (e) => {
    const bouton = e.target.closest('button[data-pas]');
    if (!bouton) return;
    const i = Number(bouton.closest('[data-i]').dataset.i);
    etageres[i].places = Math.min(MAX_PLACES, Math.max(1, etageres[i].places + Number(bouton.dataset.pas)));
    bouton.closest('.quantite').querySelector('output').textContent = etageres[i].places;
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
    form.elements.nom.value = `${m.marque} ${m.modele}`;
    form.elements.type.value = typeRangementDuModele(m);
    zoneErreur.textContent = '';
    form.elements.facade.value = facadeParDefaut(etageres); // recalculé au choix d'un modèle seulement
    majChamps(); dessinerPerso(); afficherInfo();
    // Répartition inégale : on montre directement le détail.
    basculerPerso(!etageres.every((e) => e.places === etageres[0].places));
  });

  /* ---------- Enregistrement ---------- */
  function lire() {
    const nom = form.elements.nom.value.trim();
    if (!nom) return { erreur: 'Donnez un nom au rangement.' };
    if (etageres.length < 1 || etageres.length > MAX_ETAGERES) return { erreur: `Le nombre d'étagères doit être entre 1 et ${MAX_ETAGERES}.` };
    if (etageres.some((e) => !Number.isInteger(e.places) || e.places < 1 || e.places > MAX_PLACES)) {
      return { erreur: `Chaque étagère doit avoir entre 1 et ${MAX_PLACES} places.` };
    }
    const facade = form.elements.facade.value.trim() === '' ? facadeParDefaut(etageres) : entier(form.elements.facade.value, 1, MAX_FACADE);
    if (facade === null) return { erreur: `Les bouteilles de front doivent être entre 1 et ${MAX_FACADE}.` };
    return { champs: { nom, type: form.elements.type.value, facade, etageres: etageres.map((e) => ({ nom: e.nom.trim(), places: e.places })) } };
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
