// Frise horizontale de la fenêtre de dégustation (HTML + CSS, sans bibliothèque).
import { esc } from './util.js';

const LIBELLES_SEGMENTS = { jeunesse: 'En garde', maturite: 'Prêt à boire', apogee: 'Apogée', declin: 'À boire vite' };

// segments : [{ phase, de, a }] en années (de inclus, a exclu). aujourdhui : Date. notes : années clés sous la frise.
function dessiner(segments, aujourdhui, notes, resume) {
  const debut = segments[0].de;
  const fin = segments[segments.length - 1].a;
  const total = fin - debut;
  const pct = (annee) => ((annee - debut) / total) * 100;

  // Position d'aujourd'hui dans l'année, ramenée dans la frise.
  const debutAnnee = new Date(aujourdhui.getFullYear(), 0, 1);
  const finAnnee = new Date(aujourdhui.getFullYear() + 1, 0, 1);
  const fraction = (aujourdhui - debutAnnee) / (finAnnee - debutAnnee);
  const position = Math.min(100, Math.max(0, pct(aujourdhui.getFullYear() + fraction)));

  const barres = segments.filter((s) => s.a > s.de).map((s) => `
    <span class="frise-segment frise-${s.phase}" style="flex:${s.a - s.de}" title="${LIBELLES_SEGMENTS[s.phase]} : ${s.de}–${s.a - 1}"></span>`).join('');

  return `
    <div class="frise" role="img" aria-label="${esc(resume)}">
      <div class="frise-barre">${barres}
        <b class="frise-repere${position < 12 ? ' au-debut' : position > 88 ? ' a-la-fin' : ''}" style="left:${position}%"><i>Aujourd'hui</i></b>
      </div>
      <ul class="frise-annees">${notes.map((n) => `<li><strong>${esc(n.annee)}</strong> ${esc(n.texte)}</li>`).join('')}</ul>
    </div>`;
}

// Frise d'une estimation : de l'année de base jusqu'à la limite (+1 an), quatre segments.
export function friseEstimation(estimation, aujourdhui) {
  const a = estimation.annees;
  const segments = [
    { phase: 'jeunesse', de: a.base, a: a.debut },
    { phase: 'maturite', de: a.debut, a: a.apogeeDebut },
    { phase: 'apogee', de: a.apogeeDebut, a: a.apogeeFin + 1 },
    { phase: 'declin', de: a.apogeeFin + 1, a: a.limite + 1 }
  ];
  const notes = [
    { annee: a.debut, texte: 'buvable' },
    { annee: `${a.apogeeDebut}–${a.apogeeFin}`, texte: 'apogée' },
    { annee: a.limite, texte: 'limite' }
  ];
  return dessiner(segments, aujourdhui, notes,
    `Estimation : buvable dès ${a.debut}, apogée de ${a.apogeeDebut} à ${a.apogeeFin}, à boire avant ${a.limite + 1}.`);
}

// Frise d'une fenêtre sourcée : apogée jusqu'à l'année de fin exclue, puis cette dernière année en déclin.
export function friseSourcee(fenetre, aujourdhui) {
  const segments = [
    { phase: 'apogee', de: fenetre.anneeDebut, a: fenetre.anneeFin },
    { phase: 'declin', de: fenetre.anneeFin, a: fenetre.anneeFin + 1 }
  ];
  const notes = [
    { annee: fenetre.anneeDebut, texte: 'début' },
    { annee: fenetre.anneeFin, texte: 'dernière année' }
  ];
  return dessiner(segments, aujourdhui, notes,
    `Source : apogée de ${fenetre.anneeDebut} à ${fenetre.anneeFin}.`);
}
