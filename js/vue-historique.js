// Vins > Historique : toutes les bouteilles bues, de la plus récente à la plus ancienne, regroupées par mois.
import { db } from './db.js';
import { esc, vignette, pluriel } from './util.js';

const nomMois = (d) => {
  const t = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const jourCourt = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); // « 13 déc. »

export async function vueHistorique(zone) {
  const consommations = await db.consommations.toArray();
  const vins = await db.vins.bulkGet(consommations.map((c) => c.vinId));
  const lignes = consommations
    .map((c, i) => ({ c, vin: vins[i], date: new Date(c.date) }))
    .filter((x) => x.vin && !Number.isNaN(x.date.getTime()))
    .sort((a, b) => b.date - a.date || b.c.id - a.c.id);

  if (lignes.length === 0) {
    zone.innerHTML = `<div class="etat-vide">
      <h2>Aucune bouteille bue</h2>
      <p>Les bouteilles que vous boirez apparaîtront ici, de la plus récente à la plus ancienne.</p>
      <a class="bouton bouton-principal" href="#/vins">Voir mes vins</a></div>`;
    return;
  }

  const maintenant = new Date();
  const ceMois = lignes.filter((x) => x.date.getFullYear() === maintenant.getFullYear() && x.date.getMonth() === maintenant.getMonth()).length;
  const total = `${pluriel(lignes.length, 'bouteille bue', 'bouteilles bues')}${ceMois > 0 ? ` · dont ${ceMois} ce mois-ci` : ''}`;

  const groupes = [];
  for (const x of lignes) {
    const cle = nomMois(x.date);
    let g = groupes[groupes.length - 1];
    if (!g || g.cle !== cle) { g = { cle, lignes: [] }; groupes.push(g); }
    g.lignes.push(x);
  }

  zone.innerHTML = `<p class="resume" id="total-historique">${esc(total)}</p>
    ${groupes.map((g) => `<section class="historique-mois" aria-label="${esc(g.cle)}">
      <h2 class="historique-mois-titre">${esc(g.cle)}</h2>
      <ul class="historique-liste">
        ${g.lignes.map(({ c, vin, date }) => `<li><a class="historique-ligne" href="#/vin/${vin.id}">
          <span class="historique-date">${esc(jourCourt(date))}</span>
          ${vignette(vin, { compacte: true })}
          <span class="historique-texte">
            <span class="historique-vin"><strong>${esc(vin.domaine || vin.cuvee)}</strong>${vin.domaine && vin.cuvee ? ` ${esc(vin.cuvee)}` : ''}${vin.millesime ? ` ${vin.millesime}` : ''}</span>
            ${c.note ? `<span class="historique-note">${esc(c.note)}</span>` : ''}
          </span></a></li>`).join('')}
      </ul></section>`).join('')}`;
}
