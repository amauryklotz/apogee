// Éléments d'interface réutilisables : feuilles (boîtes de dialogue), messages, sélecteur de quantité.
import { esc, html } from './util.js';

// Affiche une feuille en bas d'écran (élément <dialog>) et attend le choix de l'utilisateur.
// erreur : message d'erreur facultatif, affiché en rouge. corps : élément DOM facultatif.
// boutons : [{ id, libelle, style: 'principal' | 'danger' | 'secondaire' }]
// Renvoie l'id du bouton choisi, ou null si la feuille est fermée sans choix.
export function feuille({ titre, message = '', erreur = '', corps = null, boutons }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'feuille';
    d.setAttribute('aria-labelledby', 'feuille-titre');
    d.innerHTML = `
      <div class="feuille-contenu">
        <h2 id="feuille-titre">${esc(titre)}</h2>
        ${message ? `<p class="feuille-message">${esc(message)}</p>` : ''}
        ${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}
        <div class="feuille-corps"></div>
        <div class="feuille-actions"></div>
      </div>`;
    if (corps) d.querySelector('.feuille-corps').append(corps);

    let choix = null;
    const zoneActions = d.querySelector('.feuille-actions');
    for (const b of boutons) {
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = `bouton bouton-${b.style || 'secondaire'}`;
      bouton.textContent = b.libelle;
      // Pour une action dangereuse, le focus initial va sur « Annuler ».
      if (b.autofocus) bouton.autofocus = true;
      bouton.addEventListener('click', () => { choix = b.id; d.close(); });
      zoneActions.append(bouton);
    }
    // Un toucher sur le fond grisé ferme la feuille.
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { d.remove(); resolve(choix); });

    document.body.append(d);
    d.showModal();
  });
}

// Demande une confirmation. Renvoie true / false.
export async function confirmer({ titre, message, libelleOk = 'Confirmer', danger = false }) {
  const choix = await feuille({
    titre, message,
    boutons: [
      { id: 'ok', libelle: libelleOk, style: danger ? 'danger' : 'principal' },
      { id: 'non', libelle: 'Annuler', style: 'secondaire', autofocus: danger }
    ]
  });
  return choix === 'ok';
}

// Simple information avec un bouton OK.
export function informer(titre, message) {
  return feuille({ titre, message, boutons: [{ id: 'ok', libelle: 'OK', style: 'principal' }] });
}

// Sélecteur de quantité − / +. L'élément expose .valeur.
export function selecteurQuantite(depart = 1, min = 1, max = 999) {
  const el = html(`
    <div class="quantite">
      <button type="button" aria-label="Moins" data-pas="-1">−</button>
      <output aria-live="polite">${depart}</output>
      <button type="button" aria-label="Plus" data-pas="1">+</button>
    </div>`);
  let valeur = depart;
  const sortie = el.querySelector('output');
  el.addEventListener('click', (e) => {
    const bouton = e.target.closest('button');
    if (!bouton) return;
    valeur = Math.min(max, Math.max(min, valeur + Number(bouton.dataset.pas)));
    sortie.textContent = valeur;
  });
  Object.defineProperty(el, 'valeur', { get: () => valeur });
  return el;
}

// Petit message temporaire en bas d'écran.
let minuteur;
export function toast(texte) {
  const el = document.getElementById('toast');
  el.textContent = texte;
  el.classList.add('visible');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => el.classList.remove('visible'), 2600);
}

// En-tête d'écran avec bouton retour facultatif et action facultative à droite.
export function entete({ titre, retour = null, action = null }) {
  return `
    <header class="entete entete-page">
      ${retour ? `<a class="entete-retour" href="${retour}" aria-label="Retour">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>` : '<span class="entete-vide"></span>'}
      <h1 class="entete-titre">${esc(titre)}</h1>
      ${action ? `<a class="entete-action" href="${action.href}">${esc(action.libelle)}</a>` : '<span class="entete-vide"></span>'}
    </header>`;
}
