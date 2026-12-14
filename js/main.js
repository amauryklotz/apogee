// Point d'entrée : navigation par hash, service worker, stockage persistant.
import { vueMesVins, vueEnvies, vueHistoriqueVins } from './vue-vins.js';
import { vuePlanCave } from './vue-plan.js';
import { noterRoute } from './nav.js';
import { vueRangement } from './vue-rangement.js';
import { vueStats } from './vue-stats.js';
import { vueFormulaire } from './vue-formulaire.js';
import { vueFiche } from './vue-fiche.js';
import { vueReglages, exportEnRetard } from './vue-reglages.js';
import { db } from './db.js';
import { libererPhotos } from './util.js';
import { ouvrirCamera, preparerCamera, demanderFormulaireManuel } from './camera.js';
import { lireCleApi } from './prefs.js';

const racine = document.getElementById('vue');

/* ---------- Routage ---------- */
// Chaque route : un motif, l'onglet à mettre en avant, et la fonction qui dessine l'écran.
const ROUTES = [
  { motif: /^\/cave$/, onglet: 'cave', vue: () => vuePlanCave(racine) },
  { motif: /^\/vins$/, onglet: 'vins', vue: () => vueMesVins(racine) },
  { motif: /^\/vins\/historique$/, onglet: 'vins', vue: () => vueHistoriqueVins(racine) },
  { motif: /^\/vins\/envies$/, onglet: 'vins', vue: () => vueEnvies(racine) },
  { motif: /^\/stats$/, onglet: 'stats', vue: () => vueStats(racine) },
  { motif: /^\/rangement\/nouveau$/, onglet: 'reglages', vue: () => vueRangement(racine) },
  { motif: /^\/rangement\/(\d+)(\/modele)?$/, onglet: 'reglages', vue: (m) => vueRangement(racine, Number(m[1]), { versModele: Boolean(m[2]) }) },
  { motif: /^\/ajouter$/, onglet: 'ajouter', vue: () => vueFormulaire(racine) },
  { motif: /^\/vin\/(\d+)$/, onglet: 'vins', vue: (m) => vueFiche(racine, Number(m[1])) },
  { motif: /^\/modifier\/(\d+)$/, onglet: 'vins', vue: (m) => vueFormulaire(racine, Number(m[1])) },
  { motif: /^\/reglages(\/cle)?$/, onglet: 'reglages', vue: (m) => vueReglages(racine, { versCle: Boolean(m[1]) }) }
];

// Anciennes adresses : redirigées vers les nouvelles (1.5.0).
const REDIRECTIONS = [
  [/^\/souhaits(\/.*)?$/, '#/vins/envies'],
  [/^\/cave\/plan$/, '#/cave'],
  [/^\/cave\/liste$/, '#/vins'],
  [/^\/vins\/souhaits$/, '#/vins/envies']
];

async function naviguer() {
  const chemin = location.hash.slice(1);
  if (!chemin || chemin === '/') { location.replace('#/cave'); return; }
  const redirection = REDIRECTIONS.find(([motif]) => motif.test(chemin));
  if (redirection) { location.replace(redirection[1]); return; }

  const route = ROUTES.map((r) => ({ r, m: chemin.match(r.motif) })).find((x) => x.m);
  if (!route) { location.replace('#/cave'); return; }

  // Onglet actif
  document.querySelectorAll('.onglets a').forEach((a) => {
    if (a.dataset.onglet === route.r.onglet) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  libererPhotos(); // les photos de l'écran précédent ne servent plus
  try {
    await route.r.vue(route.m);
  } catch (erreur) {
    console.error(erreur);
    racine.innerHTML = '<section class="page"><div class="etat-vide"><h2>Oups</h2><p>Une erreur est survenue en affichant cet écran.</p><a class="bouton bouton-principal" href="#/cave">Retour à la cave</a></div></section>';
  }
  noterRoute(chemin);
  window.scrollTo(0, 0);
  majPointRappel();
}
window.addEventListener('hashchange', naviguer);

// Petit point sur l'onglet Réglages quand un export est conseillé (et qu'il y a des données).
async function majPointRappel() {
  const point = document.querySelector('.point-rappel');
  point.hidden = !(exportEnRetard() && (await db.vins.count()) > 0);
}
document.addEventListener('apogee:export', majPointRappel);

/* ---------- Bouton + : directement l'appareil photo ---------- */
// Le click() de l'input doit partir dans le gestionnaire du toucher, sans await ni navigation avant (activation utilisateur iOS).
preparerCamera();
document.querySelector('.onglet-ajout').addEventListener('click', (e) => {
  if (!lireCleApi()) { demanderFormulaireManuel(); return; } // sans clé : le lien mène au formulaire manuel
  e.preventDefault();
  ouvrirCamera();
});

/* ---------- Stockage persistant ---------- */
// Au premier lancement, on demande au navigateur de ne pas effacer nos données.
async function demanderPersistance() {
  if (!navigator.storage || !navigator.storage.persist) return;
  if (localStorage.getItem('apogee.persistTente')) return;
  try {
    const accorde = await navigator.storage.persist();
    localStorage.setItem('apogee.persistTente', accorde ? 'oui' : 'non');
  } catch (erreur) {
    console.warn('persist() a échoué', erreur);
  }
}

/* ---------- Service worker et bandeau de mise à jour ---------- */
function afficherBandeau(workerEnAttente) {
  const bandeau = document.getElementById('bandeau-maj');
  bandeau.hidden = false;
  document.getElementById('bouton-maj').addEventListener('click', () => {
    // Quand la nouvelle version prend la main, on recharge la page.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    workerEnAttente.postMessage('ACTIVER');
  });
}

async function enregistrerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const inscription = await navigator.serviceWorker.register('./sw.js');
    // Une version déjà installée et en attente (page rouverte plus tard)
    if (inscription.waiting && navigator.serviceWorker.controller) afficherBandeau(inscription.waiting);
    inscription.addEventListener('updatefound', () => {
      const nouveau = inscription.installing;
      nouveau.addEventListener('statechange', () => {
        // « installed » avec un ancien worker actif = vraie mise à jour (pas la première installation)
        if (nouveau.state === 'installed' && navigator.serviceWorker.controller) afficherBandeau(nouveau);
      });
    });
  } catch (erreur) {
    console.warn('Service worker non enregistré', erreur);
  }
}

naviguer();
demanderPersistance();
enregistrerServiceWorker();
localStorage.removeItem('apogee-completion-auto'); // ancienne préférence (1.2.2), plus utilisée
