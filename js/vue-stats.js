// Onglet « Stats » : totaux, valeur de la cave, répartitions en barres horizontales (HTML/CSS).
import { enregistrerPrixMarche } from './db.js';
import { caveAvecStatuts } from './statuts.js';
import { calculerStats } from './stats.js';
import { estimerPrix } from './prix.js';
import { ErreurScan, messageErreur } from './scan.js';
import { lireCleApi } from './prefs.js';
import { entete, feuille } from './ui.js';
import { esc, pluriel, formaterEuros, PASTILLES } from './util.js';
import { ouvrirListeAvecRecherche } from './vue-vins.js';

// Erreurs qui arrêtent tout le lot (inutile de continuer).
const ERREURS_FATALES = ['cle', 'invalide', 'recherche-web', 'occupe', 'serveur', 'credit', 'delai', 'hors-ligne', 'reseau', 'http'];

// Pour le fond de chaque barre : { fond, contour }. Le contour garde la barre visible sur la piste (contraste non textuel >= 3:1).
const BORDEAUX = '#9B1B3A';
const OR_FONCE = '#8C6A2F';
const ARDOISE = '#6E6466';
const BARRES_STATUT = {
  jeunesse: { fond: '#FFFFFF', contour: BORDEAUX },
  maturite: { fond: '#F1E4E2', contour: OR_FONCE },
  apogee: { fond: '#C9A66B', contour: OR_FONCE },
  declin: { fond: BORDEAUX, contour: BORDEAUX },
  passe: { fond: '#EDE8E7', contour: ARDOISE }
};
const barreCouleur = (hex) => ({ fond: hex, contour: hex === PASTILLES.Rouge ? BORDEAUX : (hex === PASTILLES.Autre ? ARDOISE : OR_FONCE) });
const BARRE_OR = { fond: '#C9A66B', contour: OR_FONCE };

// Part du total, en français : 33 %.
const pourcent = (n, total) => `${Math.round((n / total) * 100)} %`;

// total : nombre de bouteilles de la cave. Chaque barre est la part du total (un vin à plusieurs cépages compte dans chacun).
function section(titre, lignes, total, { cliquable = false, style = null, note = '' } = {}) {
  if (lignes.length === 0) return '';
  const barres = lignes.map((l) => {
    const { fond, contour } = style ? style(l) : BARRE_OR;
    const largeur = Math.min(100, Math.max(3, (l.bouteilles / total) * 100));
    const valeur = `${l.bouteilles} · ${pourcent(l.bouteilles, total)}${l.valeur > 0 ? ` · ${formaterEuros(l.valeur)}` : ''}`;
    const contenu = `<span class="barre-libelle">${esc(l.libelle)}</span>
      <span class="barre-valeur">${valeur}</span>
      <span class="barre-piste"><i style="width:${largeur}%;background:${fond};border-color:${contour}"></i></span>`;
    return cliquable && !l.autres
      ? `<li><button type="button" class="barre barre-lien" data-recherche="${esc(l.libelle)}">${contenu}</button></li>`
      : `<li><div class="barre">${contenu}</div></li>`;
  }).join('');
  return `<section class="carte-fiche stats-section"><h2 class="etiquette-or">${esc(titre)}</h2>
    <ul class="barres">${barres}</ul>${note ? `<p class="secondaire">${esc(note)}</p>` : ''}</section>`;
}

const tuile = (libelle, valeur, detail = '') => `<div class="tuile"><span class="tuile-libelle">${esc(libelle)}</span>
  <strong class="tuile-valeur">${valeur}</strong>${detail ? `<span class="secondaire">${esc(detail)}</span>` : ''}</div>`;

export async function vueStats(racine, bilan = '') {
  const elements = await caveAvecStatuts();
  const s = calculerStats(elements);
  const t = s.total;

  if (elements.length === 0) {
    racine.innerHTML = `${entete({ titre: 'Statistiques' })}
      <section class="page"><div class="etat-vide"><h2>Rien à compter</h2><p>Ajoutez des vins à votre cave pour voir les statistiques.</p>
      <a class="bouton bouton-principal" href="#/ajouter">Ajouter un vin</a></div></section>`;
    return;
  }

  const sansPrix = elements.filter((x) => !x.vin.prixMarche);
  const millesimes = [...s.parMillesime, ...(s.nonMillesime ? [s.nonMillesime] : [])];

  racine.innerHTML = `
    ${entete({ titre: 'Statistiques' })}
    <section class="page fiche">
      <div class="tuiles" id="tuiles">
        ${tuile('Bouteilles', t.bouteilles)}
        ${tuile('Références', t.references)}
        ${tuile("Valeur d'achat", t.nbAvecAchat ? formaterEuros(t.valeurAchat) : '—', t.nbAvecAchat ? `${t.nbAvecAchat} vins sur ${t.references} avec un prix` : 'Aucun prix renseigné')}
        ${tuile('Valeur de marché estimée', t.nbEstimes ? formaterEuros(t.valeurMarche) : '—', `${t.nbEstimes} vins sur ${t.references} estimés`)}
        ${tuile('Plus-value', t.nbPlusValue ? formaterEuros(t.plusValue) : '—', t.nbPlusValue ? `marché − achat, sur ${t.nbPlusValue} vins` : 'Il faut un prix d\'achat et un prix de marché')}
      </div>

      <section class="carte-fiche" id="zone-prix">
        <h2 class="etiquette-or">Prix du marché</h2>
        <p class="secondaire">${sansPrix.length ? `${pluriel(sansPrix.length, 'vin sans prix du marché', 'vins sans prix du marché')}.` : 'Tous les vins ont un prix du marché.'}</p>
        <p class="erreur" id="erreur-lot" role="alert"></p>
        <a href="#/reglages/cle" class="lien-discret" id="lien-cle" hidden>Ouvrir les Réglages</a>
        <p id="bilan-lot" role="status">${esc(bilan)}</p>
        <div id="progression" hidden>
          <p class="scan-chargement"><i class="spinner" aria-hidden="true"></i> <span id="texte-progression"></span></p>
          <button type="button" class="bouton bouton-secondaire" id="annuler-lot">Annuler</button>
        </div>
        <button type="button" class="bouton bouton-secondaire" id="estimer-lot" ${sansPrix.length ? '' : 'disabled'}>Estimer les prix manquants</button>
      </section>

      <p class="secondaire">Répartition des bouteilles : nombre · part du total.</p>
      ${section('Par couleur', s.parCouleur, t.bouteilles, { style: (l) => barreCouleur(PASTILLES[l.libelle] || PASTILLES.Autre) })}
      ${section('Par statut', s.parStatut, t.bouteilles, { style: (l) => BARRES_STATUT[l.phase] })}
      ${section('Par région', s.parRegion, t.bouteilles, { cliquable: true })}
      ${section('Par appellation', s.parAppellation, t.bouteilles, { cliquable: true, note: s.parAppellation.some((l) => l.autres) ? 'Les 10 premières appellations, les autres sont regroupées.' : '' })}
      ${section('Par cépage', s.parCepage, t.bouteilles, { cliquable: true, note: 'Un assemblage compte pour chacun de ses cépages : la part est celle des bouteilles qui contiennent ce cépage.' })}
      ${section('Par millésime', millesimes, t.bouteilles)}
    </section>`;

  // Toucher une barre : Mes vins avec la recherche préremplie.
  racine.querySelectorAll('[data-recherche]').forEach((b) => b.addEventListener('click', () => {
    const libelle = b.dataset.recherche;
    ouvrirListeAvecRecherche(/non renseign/i.test(libelle) ? '' : libelle);
  }));

  /* ---------- Lot : estimer les prix manquants ---------- */
  const boutonLot = racine.querySelector('#estimer-lot');
  boutonLot.addEventListener('click', async () => {
    const erreur = racine.querySelector('#erreur-lot');
    erreur.textContent = ''; racine.querySelector('#lien-cle').hidden = true;
    const cle = lireCleApi();
    if (!cle) { erreur.textContent = messageErreur(new ErreurScan('cle')); racine.querySelector('#lien-cle').hidden = false; return; }

    const choix = await feuille({
      titre: 'Estimer les prix manquants',
      message: `${pluriel(sansPrix.length, 'vin sans prix du marché', 'vins sans prix du marché')}. Chaque estimation lance jusqu'à 3 recherches web facturées sur votre compte Anthropic (10 $ les 1 000 recherches, plus la lecture des pages).`,
      boutons: [{ id: 'ok', libelle: 'Lancer', style: 'principal' }, { id: 'non', libelle: 'Annuler' }]
    });
    if (choix !== 'ok') return;

    const controleur = new AbortController();
    racine.querySelector('#annuler-lot').onclick = () => controleur.abort();
    racine.querySelector('#progression').hidden = false;
    boutonLot.disabled = true;
    let faits = 0; let sans = 0; let arret = '';
    let parti = false; // vrai si l'utilisateur a quitté l'écran pendant le lot
    for (let i = 0; i < sansPrix.length; i++) {
      if (!racine.contains(boutonLot)) { controleur.abort(); parti = true; break; }
      const { vin } = sansPrix[i];
      racine.querySelector('#texte-progression').textContent = `Estimation ${i + 1}/${sansPrix.length} : ${vin.domaine || vin.cuvee}`;
      try {
        await enregistrerPrixMarche(vin.id, await estimerPrix(cle, vin, controleur.signal));
        faits++;
      } catch (e) {
        const type = e instanceof ErreurScan ? e.type : 'autre';
        if (type === 'annule') { arret = 'Annulé'; break; }
        if (ERREURS_FATALES.includes(type)) { arret = messageErreur(e); break; }
        sans++; // prix introuvable ou réponse illisible : on passe au vin suivant
      }
    }
    if (parti || !racine.contains(boutonLot)) return; // on a changé d'écran : rien à rafraîchir
    const resume = `${arret ? `${arret}. ` : ''}${pluriel(faits, 'prix enregistré', 'prix enregistrés')}`
      + `${sans ? `, ${pluriel(sans, 'vin sans prix fiable', 'vins sans prix fiable')}` : ''}.`;
    await vueStats(racine, resume);
  });
}
