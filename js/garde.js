// Table de garde d'Apogée : repères généraux pour estimer la fenêtre de dégustation.
// Ce sont des ordres de grandeur d'usage courant (garde typique par appellation et niveau),
// pas des sources : l'app les affiche toujours avec le libellé « Estimation ».
//
// Chaque durée est un quadruplet en années après le millésime :
//   [buvableDès, apogéeDébut, apogéeFin, limite]
//   jeunesse  : avant buvableDès
//   maturité  : de buvableDès à apogéeDébut
//   apogée    : de apogéeDébut à apogéeFin
//   déclin    : de apogéeFin à limite, puis « passé »
// Les clés de couleur sont celles de l'app : 'Rouge', 'Blanc', 'Rosé', 'Effervescent',
// 'Moelleux / liquoreux', 'Autre'.

export const VERSION_TABLE = 1;

// Repli quand aucune appellation ne correspond, ou quand l'appellation n'a pas cette couleur.
export const GENERIQUES = {
  'Rouge': [1, 2, 5, 8],
  'Blanc': [0, 1, 3, 5],
  'Rosé': [0, 0, 1, 2],
  'Effervescent': [0, 1, 3, 5],
  'Moelleux / liquoreux': [3, 5, 15, 25],
  'Autre': [1, 2, 5, 8],
};

// Vin non millésimé : la base est l'année d'entrée en cave (ou de création de la fiche).
// Une entrée peut fournir `nonMillesime` (même forme que `vins`) pour ce cas.

// Raccourcis pour les durées répétées.
const ROSE_PRIMEUR = [0, 0, 1, 2];
const BLANC_FRUIT = [0, 1, 2, 4];

export const APPELLATIONS = [
  // ---------------- Bordeaux ----------------
  { region: 'Bordeaux', noms: ['bordeaux', 'bordeaux superieur', 'bordeaux clairet'],
    vins: { 'Rouge': [2, 3, 6, 10], 'Blanc': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR, 'Moelleux / liquoreux': [2, 3, 8, 12] } },
  { region: 'Bordeaux', noms: ['cotes de bordeaux', 'blaye cotes de bordeaux', 'castillon cotes de bordeaux', 'francs cotes de bordeaux', 'cadillac cotes de bordeaux', 'cotes de bourg', 'blaye', 'fronsac', 'canon fronsac', 'lalande de pomerol', 'montagne saint emilion', 'lussac saint emilion', 'puisseguin saint emilion', 'saint georges saint emilion'],
    vins: { 'Rouge': [3, 5, 10, 15], 'Blanc': [1, 1, 3, 5] } },
  { region: 'Bordeaux', noms: ['medoc', 'haut medoc', 'listrac medoc', 'listrac', 'moulis', 'moulis en medoc'],
    vins: { 'Rouge': [4, 6, 12, 18] },
    niveaux: [
      { libelle: 'Grand cru classé', mots: ['grand cru classe'], vins: { 'Rouge': [8, 12, 25, 35] } },
      { libelle: 'Cru bourgeois', mots: ['cru bourgeois'], vins: { 'Rouge': [4, 7, 14, 20] } },
    ] },
  { region: 'Bordeaux', noms: ['pauillac', 'saint julien', 'saint estephe', 'margaux'],
    vins: { 'Rouge': [5, 8, 18, 30] },
    niveaux: [
      { libelle: 'Premier grand cru classé', mots: ['premier grand cru classe', '1er grand cru classe', '1er cru classe en 1855', 'premier cru classe'], vins: { 'Rouge': [10, 15, 35, 50] } },
      { libelle: 'Grand cru classé', mots: ['grand cru classe', 'cru classe'], vins: { 'Rouge': [8, 12, 25, 40] } },
      { libelle: 'Cru bourgeois', mots: ['cru bourgeois'], vins: { 'Rouge': [4, 7, 14, 20] } },
    ] },
  { region: 'Bordeaux', noms: ['pessac leognan'],
    vins: { 'Rouge': [5, 8, 18, 30], 'Blanc': [2, 4, 12, 20] },
    niveaux: [
      { libelle: 'Cru classé de Graves', mots: ['cru classe', 'grand cru classe'], vins: { 'Rouge': [7, 10, 25, 35], 'Blanc': [3, 5, 15, 25] } },
    ] },
  { region: 'Bordeaux', noms: ['graves', 'graves superieures'],
    vins: { 'Rouge': [3, 5, 10, 15], 'Blanc': [1, 2, 6, 10], 'Moelleux / liquoreux': [3, 5, 12, 20] } },
  { region: 'Bordeaux', noms: ['saint emilion'],
    vins: { 'Rouge': [3, 5, 10, 15] } },
  { region: 'Bordeaux', noms: ['saint emilion grand cru'],
    vins: { 'Rouge': [4, 7, 15, 25] },
    niveaux: [
      { libelle: 'Premier grand cru classé', mots: ['premier grand cru classe', '1er grand cru classe'], vins: { 'Rouge': [8, 12, 30, 45] } },
      { libelle: 'Grand cru classé', mots: ['grand cru classe'], vins: { 'Rouge': [6, 9, 20, 30] } },
    ] },
  { region: 'Bordeaux', noms: ['pomerol'],
    vins: { 'Rouge': [5, 8, 20, 30] } },
  { region: 'Bordeaux', noms: ['entre deux mers', 'graves de vayres'],
    vins: { 'Blanc': BLANC_FRUIT, 'Rouge': [2, 3, 6, 8] } },
  { region: 'Bordeaux', noms: ['sauternes', 'barsac'],
    vins: { 'Moelleux / liquoreux': [5, 10, 30, 50], 'Blanc': [5, 10, 30, 50] },
    niveaux: [
      { libelle: 'Premier cru classé', mots: ['premier cru superieur', 'premier cru classe', '1er cru classe'], vins: { 'Moelleux / liquoreux': [8, 15, 40, 60], 'Blanc': [8, 15, 40, 60] } },
    ] },
  { region: 'Bordeaux', noms: ['loupiac', 'cadillac', 'sainte croix du mont', 'cerons'],
    vins: { 'Moelleux / liquoreux': [3, 5, 15, 25], 'Blanc': [3, 5, 15, 25] } },

  // ---------------- Bourgogne ----------------
  { region: 'Bourgogne', noms: ['bourgogne', 'bourgogne cote d or', 'bourgogne hautes cotes de nuits', 'bourgogne hautes cotes de beaune', 'coteaux bourguignons', 'bourgogne passetoutgrain', 'bourgogne epineuil', 'irancy'],
    vins: { 'Rouge': [2, 2, 5, 8], 'Blanc': [1, 2, 5, 7], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Bourgogne', noms: ['bourgogne aligote', 'bouzeron'],
    vins: { 'Blanc': [0, 1, 3, 5] } },
  { region: 'Bourgogne', noms: ['macon', 'macon villages', 'macon lugny', 'macon fuisse', 'macon cruzille', 'macon pierreclos'],
    vins: { 'Blanc': [1, 1, 3, 5], 'Rouge': [1, 2, 4, 6] } },
  { region: 'Bourgogne', noms: ['saint veran', 'vire clesse', 'pouilly loche', 'pouilly vinzelles'],
    vins: { 'Blanc': [1, 2, 5, 8] } },
  { region: 'Bourgogne', noms: ['pouilly fuisse'],
    vins: { 'Blanc': [2, 3, 8, 12] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Blanc': [3, 5, 10, 15] } }] },
  { region: 'Bourgogne', noms: ['petit chablis'],
    vins: { 'Blanc': [0, 1, 3, 4] } },
  { region: 'Bourgogne', noms: ['chablis'],
    vins: { 'Blanc': [1, 2, 5, 8] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Blanc': [3, 5, 10, 15] } }] },
  { region: 'Bourgogne', noms: ['chablis grand cru', 'les clos', 'vaudesir', 'valmur', 'grenouilles', 'blanchot', 'bougros', 'les preuses'],
    vins: { 'Blanc': [5, 8, 18, 25] } },
  // Côte de Nuits, villages rouges
  { region: 'Bourgogne', noms: ['gevrey chambertin', 'chambolle musigny', 'morey saint denis', 'vougeot', 'vosne romanee', 'nuits saint georges', 'fixin', 'marsannay', 'cote de nuits villages'],
    vins: { 'Rouge': [4, 6, 12, 18], 'Blanc': [2, 3, 8, 12], 'Rosé': [0, 0, 2, 3] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Rouge': [6, 8, 18, 25], 'Blanc': [3, 5, 10, 15] } }] },
  // Grands crus rouges de la Côte de Nuits et Corton
  { region: 'Bourgogne', noms: ['chambertin', 'chambertin clos de beze', 'charmes chambertin', 'mazoyeres chambertin', 'mazis chambertin', 'latricieres chambertin', 'griotte chambertin', 'chapelle chambertin', 'ruchottes chambertin', 'clos de la roche', 'clos saint denis', 'clos de tart', 'clos des lambrays', 'bonnes mares', 'musigny', 'clos de vougeot', 'clos vougeot', 'echezeaux', 'grands echezeaux', 'richebourg', 'romanee saint vivant', 'romanee conti', 'la romanee', 'la tache', 'la grande rue', 'corton'],
    vins: { 'Rouge': [8, 12, 25, 35], 'Blanc': [5, 8, 18, 25] } },
  // Côte de Beaune
  { region: 'Bourgogne', noms: ['beaune', 'savigny les beaune', 'chorey les beaune', 'aloxe corton', 'pernand vergelesses', 'ladoix', 'santenay', 'maranges', 'monthelie', 'auxey duresses', 'saint romain', 'saint aubin', 'cote de beaune', 'cote de beaune villages'],
    vins: { 'Rouge': [3, 5, 10, 15], 'Blanc': [2, 3, 8, 12] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Rouge': [5, 7, 15, 22], 'Blanc': [3, 5, 12, 16] } }] },
  { region: 'Bourgogne', noms: ['pommard', 'volnay'],
    vins: { 'Rouge': [4, 6, 14, 20] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Rouge': [6, 8, 18, 25] } }] },
  { region: 'Bourgogne', noms: ['meursault', 'puligny montrachet', 'chassagne montrachet'],
    vins: { 'Blanc': [3, 4, 10, 14], 'Rouge': [3, 5, 10, 15] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Blanc': [4, 6, 14, 20], 'Rouge': [5, 7, 15, 20] } }] },
  { region: 'Bourgogne', noms: ['montrachet', 'le montrachet', 'chevalier montrachet', 'batard montrachet', 'bienvenues batard montrachet', 'criots batard montrachet', 'corton charlemagne', 'charlemagne'],
    vins: { 'Blanc': [6, 8, 20, 30] } },
  // Côte chalonnaise
  { region: 'Bourgogne', noms: ['mercurey', 'givry', 'rully', 'montagny', 'bourgogne cote chalonnaise'],
    vins: { 'Rouge': [2, 4, 8, 12], 'Blanc': [1, 2, 6, 8] },
    niveaux: [{ libelle: 'Premier cru', mots: ['premier cru', '1er cru'], vins: { 'Rouge': [3, 5, 10, 14], 'Blanc': [2, 3, 7, 10] } }] },
  // Beaujolais
  { region: 'Beaujolais', noms: ['beaujolais', 'beaujolais nouveau', 'beaujolais primeur'],
    vins: { 'Rouge': [0, 0, 2, 3], 'Rosé': ROSE_PRIMEUR, 'Blanc': BLANC_FRUIT } },
  { region: 'Beaujolais', noms: ['beaujolais villages'],
    vins: { 'Rouge': [1, 1, 3, 5] } },
  { region: 'Beaujolais', noms: ['brouilly', 'cote de brouilly', 'regnie', 'chiroubles', 'fleurie', 'saint amour', 'julienas', 'chenas'],
    vins: { 'Rouge': [2, 3, 6, 10] } },
  { region: 'Beaujolais', noms: ['morgon', 'moulin a vent'],
    vins: { 'Rouge': [3, 4, 10, 15] } },

  // ---------------- Vallée du Rhône ----------------
  { region: 'Rhône', noms: ['cotes du rhone'],
    vins: { 'Rouge': [1, 2, 4, 6], 'Blanc': BLANC_FRUIT, 'Rosé': ROSE_PRIMEUR } },
  { region: 'Rhône', noms: ['cotes du rhone villages', 'costieres de nimes', 'ventoux', 'luberon', 'grignan les adhemar', 'duche d uzes'],
    vins: { 'Rouge': [2, 3, 6, 10], 'Blanc': BLANC_FRUIT, 'Rosé': ROSE_PRIMEUR } },
  { region: 'Rhône', noms: ['gigondas', 'vacqueyras', 'rasteau', 'cairanne', 'vinsobres', 'lirac', 'beaumes de venise'],
    vins: { 'Rouge': [3, 5, 10, 15], 'Blanc': [1, 2, 4, 6], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Rhône', noms: ['tavel'],
    vins: { 'Rosé': [1, 1, 3, 5] } },
  { region: 'Rhône', noms: ['chateauneuf du pape'],
    vins: { 'Rouge': [5, 7, 15, 25], 'Blanc': [2, 3, 8, 15] } },
  { region: 'Rhône', noms: ['hermitage', 'ermitage'],
    vins: { 'Rouge': [8, 12, 25, 40], 'Blanc': [5, 8, 20, 30] } },
  { region: 'Rhône', noms: ['cote rotie', 'cornas'],
    vins: { 'Rouge': [6, 8, 18, 25] } },
  { region: 'Rhône', noms: ['saint joseph'],
    vins: { 'Rouge': [3, 4, 8, 12], 'Blanc': [1, 2, 5, 8] } },
  { region: 'Rhône', noms: ['crozes hermitage'],
    vins: { 'Rouge': [2, 3, 7, 10], 'Blanc': [1, 2, 4, 6] } },
  { region: 'Rhône', noms: ['condrieu'],
    vins: { 'Blanc': [1, 1, 4, 6] } },
  { region: 'Rhône', noms: ['chateau grillet'],
    vins: { 'Blanc': [3, 5, 15, 20] } },
  { region: 'Rhône', noms: ['saint peray'],
    vins: { 'Blanc': [1, 2, 5, 8], 'Effervescent': [1, 1, 3, 5] } },
  { region: 'Rhône', noms: ['muscat de beaumes de venise', 'clairette de die'],
    vins: { 'Moelleux / liquoreux': [0, 1, 3, 5], 'Effervescent': [0, 0, 1, 2], 'Blanc': [0, 1, 3, 5] } },

  // ---------------- Loire ----------------
  { region: 'Loire', noms: ['sancerre'],
    vins: { 'Blanc': [1, 1, 4, 6], 'Rouge': [2, 3, 6, 8], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Loire', noms: ['pouilly fume', 'blanc fume de pouilly'],
    vins: { 'Blanc': [1, 2, 5, 8] } },
  { region: 'Loire', noms: ['menetou salon', 'quincy', 'reuilly', 'coteaux du giennois'],
    vins: { 'Blanc': [0, 1, 3, 5], 'Rouge': [1, 2, 4, 6], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Loire', noms: ['muscadet', 'muscadet sevre et maine', 'muscadet coteaux de la loire', 'muscadet cotes de grandlieu', 'gros plant du pays nantais'],
    vins: { 'Blanc': [0, 1, 3, 5] },
    niveaux: [{ libelle: 'Cru communal', mots: ['clisson', 'gorges', 'le pallet', 'goulaine', 'chateau thebaud', 'monnieres saint fiacre', 'mouzillon tillieres'], vins: { 'Blanc': [3, 5, 12, 18] } }] },
  { region: 'Loire', noms: ['vouvray'],
    vins: { 'Blanc': [2, 3, 10, 20], 'Moelleux / liquoreux': [5, 10, 40, 60], 'Effervescent': [1, 2, 5, 8] },
    niveaux: [{ libelle: 'Moelleux', mots: ['moelleux', 'liquoreux', 'demi sec'], vins: { 'Blanc': [5, 10, 40, 60] } }] },
  { region: 'Loire', noms: ['montlouis sur loire', 'montlouis'],
    vins: { 'Blanc': [2, 3, 8, 15], 'Moelleux / liquoreux': [5, 8, 25, 40], 'Effervescent': [1, 2, 4, 6] },
    niveaux: [{ libelle: 'Moelleux', mots: ['moelleux', 'liquoreux'], vins: { 'Blanc': [5, 8, 25, 40] } }] },
  { region: 'Loire', noms: ['savennieres', 'savennieres roche aux moines', 'coulee de serrant'],
    vins: { 'Blanc': [4, 6, 15, 25] } },
  { region: 'Loire', noms: ['anjou', 'anjou villages', 'anjou villages brissac'],
    vins: { 'Rouge': [1, 2, 5, 8], 'Blanc': [1, 2, 6, 10], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Loire', noms: ['rose d anjou', 'cabernet d anjou'],
    vins: { 'Rosé': [0, 0, 2, 3] } },
  { region: 'Loire', noms: ['coteaux du layon', 'bonnezeaux', 'quarts de chaume', 'coteaux de l aubance', 'chaume'],
    vins: { 'Moelleux / liquoreux': [3, 5, 25, 40], 'Blanc': [3, 5, 25, 40] } },
  { region: 'Loire', noms: ['saumur', 'saumur puy notre dame'],
    vins: { 'Rouge': [2, 3, 6, 10], 'Blanc': [1, 2, 6, 10], 'Effervescent': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Loire', noms: ['saumur champigny'],
    vins: { 'Rouge': [2, 3, 8, 12] } },
  { region: 'Loire', noms: ['chinon', 'bourgueil', 'saint nicolas de bourgueil'],
    vins: { 'Rouge': [3, 4, 10, 15], 'Rosé': ROSE_PRIMEUR, 'Blanc': [1, 2, 6, 10] } },
  { region: 'Loire', noms: ['touraine', 'touraine amboise', 'touraine chenonceaux', 'cheverny', 'valencay', 'jasnieres', 'coteaux du loir'],
    vins: { 'Rouge': [1, 1, 3, 5], 'Blanc': BLANC_FRUIT, 'Rosé': ROSE_PRIMEUR } },
  { region: 'Loire', noms: ['cremant de loire'],
    vins: { 'Effervescent': [1, 1, 3, 5] } },

  // ---------------- Alsace ----------------
  { region: 'Alsace', noms: ['alsace', 'vin d alsace'],
    vins: { 'Blanc': [1, 2, 5, 8], 'Rouge': [1, 2, 5, 8], 'Moelleux / liquoreux': [5, 10, 25, 40] },
    niveaux: [
      { libelle: 'Sélection de grains nobles', mots: ['selection de grains nobles', 'sgn'], vins: { 'Blanc': [8, 12, 30, 50], 'Moelleux / liquoreux': [8, 12, 30, 50] } },
      { libelle: 'Vendanges tardives', mots: ['vendanges tardives', 'vt'], vins: { 'Blanc': [5, 8, 20, 30], 'Moelleux / liquoreux': [5, 8, 20, 30] } },
    ] },
  { region: 'Alsace', noms: ['alsace grand cru'],
    vins: { 'Blanc': [3, 5, 12, 20], 'Moelleux / liquoreux': [5, 10, 25, 40] },
    niveaux: [
      { libelle: 'Sélection de grains nobles', mots: ['selection de grains nobles', 'sgn'], vins: { 'Blanc': [8, 12, 30, 50], 'Moelleux / liquoreux': [8, 12, 30, 50] } },
      { libelle: 'Vendanges tardives', mots: ['vendanges tardives', 'vt'], vins: { 'Blanc': [5, 8, 20, 30], 'Moelleux / liquoreux': [5, 8, 20, 30] } },
    ] },
  { region: 'Alsace', noms: ['cremant d alsace'],
    vins: { 'Effervescent': [1, 1, 3, 5] } },

  // ---------------- Champagne et crémants ----------------
  { region: 'Champagne', noms: ['champagne'],
    vins: { 'Effervescent': [5, 8, 15, 25], 'Blanc': [5, 8, 15, 25], 'Rosé': [4, 6, 12, 18] },
    nonMillesime: { 'Effervescent': [0, 1, 4, 8], 'Blanc': [0, 1, 4, 8], 'Rosé': [0, 1, 3, 5] },
    niveaux: [{ libelle: 'Cuvée de prestige', mots: ['cuvee de prestige', 'dom perignon', 'cristal', 'grande dame', 'comtes de champagne', 'krug', 'clos des goisses', 'belle epoque'], vins: { 'Effervescent': [8, 10, 25, 35], 'Blanc': [8, 10, 25, 35], 'Rosé': [6, 8, 18, 25] } }] },
  { region: 'Champagne', noms: ['coteaux champenois', 'rose des riceys'],
    vins: { 'Rouge': [2, 3, 8, 12], 'Blanc': [1, 2, 5, 8], 'Rosé': [2, 3, 8, 12] } },
  { region: 'Crémants', noms: ['cremant de bourgogne', 'cremant du jura', 'cremant de limoux', 'cremant de bordeaux', 'cremant de die', 'cremant de savoie', 'cremant'],
    vins: { 'Effervescent': [1, 1, 3, 5], 'Rosé': [0, 1, 2, 4] } },
  { region: 'Languedoc', noms: ['blanquette de limoux'],
    vins: { 'Effervescent': [0, 1, 2, 4] } },

  // ---------------- Sud-Ouest ----------------
  { region: 'Sud-Ouest', noms: ['cahors'],
    vins: { 'Rouge': [4, 6, 12, 20] } },
  { region: 'Sud-Ouest', noms: ['madiran'],
    vins: { 'Rouge': [5, 7, 15, 20] } },
  { region: 'Sud-Ouest', noms: ['irouleguy', 'saint mont', 'tursan'],
    vins: { 'Rouge': [3, 4, 8, 12], 'Blanc': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Sud-Ouest', noms: ['pecharmant'],
    vins: { 'Rouge': [4, 5, 10, 15] } },
  { region: 'Sud-Ouest', noms: ['bergerac', 'cotes de bergerac', 'cotes de duras', 'buzet', 'cotes du marmandais', 'gaillac', 'marcillac', 'brulhois'],
    vins: { 'Rouge': [2, 3, 6, 8], 'Blanc': BLANC_FRUIT, 'Rosé': ROSE_PRIMEUR, 'Moelleux / liquoreux': [2, 3, 8, 12] } },
  { region: 'Sud-Ouest', noms: ['fronton'],
    vins: { 'Rouge': [1, 2, 4, 6], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Sud-Ouest', noms: ['monbazillac', 'saussignac', 'haut montravel', 'cotes de montravel'],
    vins: { 'Moelleux / liquoreux': [3, 5, 15, 25], 'Blanc': [3, 5, 15, 25] } },
  { region: 'Sud-Ouest', noms: ['jurancon', 'pacherenc du vic bilh'],
    vins: { 'Moelleux / liquoreux': [3, 5, 15, 25], 'Blanc': [3, 5, 15, 25] } },
  { region: 'Sud-Ouest', noms: ['jurancon sec', 'pacherenc du vic bilh sec'],
    vins: { 'Blanc': [1, 2, 6, 10] } },

  // ---------------- Languedoc-Roussillon ----------------
  { region: 'Languedoc-Roussillon', noms: ['languedoc', 'coteaux du languedoc', 'corbieres', 'minervois', 'saint chinian', 'faugeres', 'fitou', 'cotes du roussillon', 'malepere', 'cabardes'],
    vins: { 'Rouge': [2, 3, 6, 10], 'Blanc': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Languedoc-Roussillon', noms: ['pic saint loup', 'terrasses du larzac', 'la clape', 'pezenas', 'grand terroir de la clape', 'minervois la liviniere', 'corbieres boutenac', 'cotes du roussillon villages', 'collioure', 'montpeyroux', 'saint drezery', 'gres de montpellier'],
    vins: { 'Rouge': [3, 4, 10, 15], 'Blanc': [1, 2, 4, 6], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Languedoc-Roussillon', noms: ['limoux'],
    vins: { 'Blanc': [1, 2, 5, 8], 'Rouge': [2, 3, 6, 10] } },
  { region: 'Languedoc-Roussillon', noms: ['banyuls', 'banyuls grand cru', 'maury', 'rivesaltes', 'rasteau vdn'],
    vins: { 'Moelleux / liquoreux': [3, 5, 30, 50], 'Rouge': [3, 5, 30, 50], 'Autre': [3, 5, 30, 50] } },
  { region: 'Languedoc-Roussillon', noms: ['muscat de rivesaltes', 'muscat de frontignan', 'muscat de lunel', 'muscat de mireval', 'muscat de saint jean de minervois'],
    vins: { 'Moelleux / liquoreux': [0, 1, 3, 5], 'Blanc': [0, 1, 3, 5] } },

  // ---------------- Provence et Corse ----------------
  { region: 'Provence', noms: ['cotes de provence', 'coteaux d aix en provence', 'coteaux varois en provence', 'coteaux varois', 'pierrevert', 'cotes de provence sainte victoire'],
    vins: { 'Rosé': ROSE_PRIMEUR, 'Rouge': [2, 3, 6, 8], 'Blanc': BLANC_FRUIT } },
  { region: 'Provence', noms: ['bandol'],
    vins: { 'Rouge': [6, 8, 18, 25], 'Rosé': [1, 1, 3, 5], 'Blanc': [1, 2, 5, 8] } },
  { region: 'Provence', noms: ['palette'],
    vins: { 'Rouge': [5, 8, 15, 25], 'Blanc': [3, 5, 12, 20], 'Rosé': [1, 2, 4, 6] } },
  { region: 'Provence', noms: ['cassis'],
    vins: { 'Blanc': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Provence', noms: ['bellet', 'les baux de provence'],
    vins: { 'Rouge': [3, 4, 8, 12], 'Blanc': [1, 2, 5, 8], 'Rosé': ROSE_PRIMEUR } },
  { region: 'Corse', noms: ['patrimonio', 'ajaccio', 'vin de corse', 'corse', 'corse calvi', 'corse porto vecchio', 'corse sartene', 'corse figari'],
    vins: { 'Rouge': [2, 3, 8, 12], 'Blanc': [1, 1, 3, 5], 'Rosé': ROSE_PRIMEUR } },

  // ---------------- Jura et Savoie ----------------
  { region: 'Jura', noms: ['arbois', 'cotes du jura', 'l etoile', 'arbois pupillin'],
    vins: { 'Rouge': [2, 3, 8, 12], 'Blanc': [2, 3, 10, 15], 'Moelleux / liquoreux': [5, 10, 30, 50] },
    niveaux: [
      { libelle: 'Vin jaune', mots: ['vin jaune'], vins: { 'Blanc': [10, 15, 50, 80], 'Autre': [10, 15, 50, 80] } },
      { libelle: 'Vin de paille', mots: ['vin de paille'], vins: { 'Blanc': [5, 10, 30, 50], 'Moelleux / liquoreux': [5, 10, 30, 50] } },
    ] },
  { region: 'Jura', noms: ['chateau chalon'],
    vins: { 'Blanc': [10, 15, 50, 80], 'Autre': [10, 15, 50, 80] } },
  { region: 'Savoie', noms: ['savoie', 'vin de savoie', 'roussette de savoie', 'chignin', 'chignin bergeron', 'apremont', 'abymes', 'jongieux', 'arbin', 'mondeuse', 'seyssel', 'bugey'],
    vins: { 'Blanc': [0, 1, 3, 5], 'Rouge': [1, 2, 5, 8], 'Rosé': ROSE_PRIMEUR } },

  // ---------------- Italie ----------------
  { region: 'Piémont', noms: ['barolo'], vins: { 'Rouge': [8, 10, 25, 35] } },
  { region: 'Piémont', noms: ['barbaresco'], vins: { 'Rouge': [6, 8, 20, 30] } },
  { region: 'Piémont', noms: ['langhe nebbiolo', 'nebbiolo d alba', 'roero', 'gattinara', 'ghemme'], vins: { 'Rouge': [2, 3, 8, 12] } },
  { region: 'Piémont', noms: ['barbera d alba', 'barbera d asti', 'dolcetto d alba'], vins: { 'Rouge': [1, 2, 5, 8] } },
  { region: 'Toscane', noms: ['brunello di montalcino'], vins: { 'Rouge': [8, 10, 25, 30] } },
  { region: 'Toscane', noms: ['rosso di montalcino'], vins: { 'Rouge': [2, 3, 6, 8] } },
  { region: 'Toscane', noms: ['chianti', 'chianti rufina', 'chianti colli senesi'], vins: { 'Rouge': [1, 2, 4, 6] },
    niveaux: [{ libelle: 'Riserva', mots: ['riserva'], vins: { 'Rouge': [3, 4, 10, 15] } }] },
  { region: 'Toscane', noms: ['chianti classico'], vins: { 'Rouge': [3, 4, 10, 15] },
    niveaux: [
      { libelle: 'Gran selezione', mots: ['gran selezione'], vins: { 'Rouge': [5, 7, 18, 25] } },
      { libelle: 'Riserva', mots: ['riserva'], vins: { 'Rouge': [5, 6, 15, 20] } },
    ] },
  { region: 'Toscane', noms: ['vino nobile di montepulciano'], vins: { 'Rouge': [4, 5, 12, 18] } },
  { region: 'Toscane', noms: ['bolgheri', 'bolgheri superiore', 'bolgheri sassicaia'], vins: { 'Rouge': [5, 7, 18, 25], 'Rosé': ROSE_PRIMEUR, 'Blanc': [1, 2, 4, 6] } },
  { region: 'Vénétie', noms: ['amarone della valpolicella', 'amarone'], vins: { 'Rouge': [5, 8, 20, 30] } },
  { region: 'Vénétie', noms: ['valpolicella ripasso', 'ripasso'], vins: { 'Rouge': [2, 3, 6, 8] } },
  { region: 'Vénétie', noms: ['valpolicella', 'valpolicella classico', 'bardolino'], vins: { 'Rouge': [1, 1, 3, 5] } },
  { region: 'Vénétie', noms: ['soave', 'soave classico', 'lugana'], vins: { 'Blanc': [0, 1, 3, 5] } },
  { region: 'Italie', noms: ['prosecco', 'prosecco superiore', 'asti', 'moscato d asti'], vins: { 'Effervescent': [0, 0, 1, 2] } },
  { region: 'Italie', noms: ['franciacorta', 'trento'], vins: { 'Effervescent': [1, 2, 5, 8] } },
  { region: 'Italie', noms: ['taurasi', 'aglianico del vulture'], vins: { 'Rouge': [6, 8, 18, 25] } },
  { region: 'Italie', noms: ['etna', 'etna rosso'], vins: { 'Rouge': [3, 4, 10, 15], 'Blanc': [1, 2, 6, 10] } },
  { region: 'Italie', noms: ['montepulciano d abruzzo', 'primitivo di manduria', 'salice salentino', 'nero d avola'], vins: { 'Rouge': [1, 2, 5, 8] } },

  // ---------------- Espagne et Portugal ----------------
  { region: 'Espagne', noms: ['rioja', 'rioja alavesa', 'rioja alta'], vins: { 'Rouge': [2, 3, 8, 12], 'Blanc': [1, 2, 5, 10], 'Rosé': ROSE_PRIMEUR },
    niveaux: [
      { libelle: 'Gran reserva', mots: ['gran reserva'], vins: { 'Rouge': [6, 8, 20, 30], 'Blanc': [5, 8, 20, 30] } },
      { libelle: 'Reserva', mots: ['reserva'], vins: { 'Rouge': [4, 5, 12, 18], 'Blanc': [3, 4, 10, 15] } },
      { libelle: 'Crianza', mots: ['crianza'], vins: { 'Rouge': [2, 3, 6, 10] } },
    ] },
  { region: 'Espagne', noms: ['ribera del duero'], vins: { 'Rouge': [4, 5, 12, 18] },
    niveaux: [
      { libelle: 'Gran reserva', mots: ['gran reserva'], vins: { 'Rouge': [6, 8, 20, 30] } },
      { libelle: 'Reserva', mots: ['reserva'], vins: { 'Rouge': [5, 6, 15, 20] } },
    ] },
  { region: 'Espagne', noms: ['priorat', 'priorato'], vins: { 'Rouge': [5, 6, 15, 20] } },
  { region: 'Espagne', noms: ['toro', 'bierzo', 'jumilla', 'montsant'], vins: { 'Rouge': [3, 4, 10, 15] } },
  { region: 'Espagne', noms: ['rias baixas', 'albarino', 'rueda', 'txakoli'], vins: { 'Blanc': BLANC_FRUIT } },
  { region: 'Espagne', noms: ['cava'], vins: { 'Effervescent': [0, 0, 2, 4] } },
  { region: 'Portugal', noms: ['porto', 'port'], vins: { 'Rouge': [0, 0, 3, 5], 'Moelleux / liquoreux': [0, 0, 3, 5], 'Autre': [0, 0, 3, 5] },
    niveaux: [
      { libelle: 'Vintage', mots: ['vintage'], vins: { 'Rouge': [15, 20, 40, 60], 'Moelleux / liquoreux': [15, 20, 40, 60], 'Autre': [15, 20, 40, 60] } },
      { libelle: 'LBV', mots: ['lbv', 'late bottled vintage'], vins: { 'Rouge': [4, 5, 10, 15], 'Moelleux / liquoreux': [4, 5, 10, 15], 'Autre': [4, 5, 10, 15] } },
    ] },
  { region: 'Portugal', noms: ['douro', 'dao', 'alentejo'], vins: { 'Rouge': [3, 4, 10, 15], 'Blanc': [1, 2, 4, 6] } },
  { region: 'Portugal', noms: ['vinho verde'], vins: { 'Blanc': [0, 0, 1, 2] } },

  // ---------------- Allemagne et Autriche ----------------
  { region: 'Allemagne', noms: ['mosel', 'moselle allemande', 'rheingau', 'pfalz', 'nahe', 'rheinhessen', 'mittelrhein', 'franken', 'wachau', 'kamptal', 'kremstal'],
    vins: { 'Blanc': [2, 3, 10, 15], 'Rouge': [2, 3, 8, 12], 'Moelleux / liquoreux': [5, 8, 20, 30] },
    niveaux: [
      { libelle: 'Trockenbeerenauslese / Eiswein', mots: ['trockenbeerenauslese', 'beerenauslese', 'eiswein'], vins: { 'Blanc': [8, 10, 40, 60], 'Moelleux / liquoreux': [8, 10, 40, 60] } },
      { libelle: 'Auslese / Spätlese', mots: ['auslese', 'spatlese'], vins: { 'Blanc': [5, 8, 20, 30], 'Moelleux / liquoreux': [5, 8, 20, 30] } },
      { libelle: 'Grosses Gewächs', mots: ['grosses gewachs', 'gg', 'smaragd'], vins: { 'Blanc': [4, 6, 15, 20] } },
    ] },

  // ---------------- Nouveau monde ----------------
  { region: 'États-Unis', noms: ['napa valley', 'oakville', 'rutherford', 'stags leap district', 'howell mountain'], vins: { 'Rouge': [4, 6, 15, 20], 'Blanc': [1, 2, 5, 8] } },
  { region: 'États-Unis', noms: ['sonoma', 'sonoma coast', 'russian river valley', 'paso robles', 'santa barbara', 'willamette valley'], vins: { 'Rouge': [3, 4, 10, 12], 'Blanc': [1, 2, 4, 6] } },
  { region: 'Australie', noms: ['barossa', 'barossa valley', 'mclaren vale', 'coonawarra', 'margaret river'], vins: { 'Rouge': [4, 5, 12, 18], 'Blanc': [1, 2, 5, 8] } },
  { region: 'Nouvelle-Zélande', noms: ['marlborough', 'central otago', 'hawkes bay'], vins: { 'Blanc': BLANC_FRUIT, 'Rouge': [2, 3, 8, 10] } },
  { region: 'Amérique du Sud', noms: ['mendoza', 'maipo', 'colchagua', 'uco valley', 'valle de uco'], vins: { 'Rouge': [2, 3, 8, 10], 'Blanc': BLANC_FRUIT } },
  { region: 'Afrique du Sud', noms: ['stellenbosch', 'swartland', 'franschhoek', 'paarl'], vins: { 'Rouge': [3, 5, 10, 15], 'Blanc': [1, 2, 5, 8] } },
];

// Effet du millésime : grands millésimes de garde (durées × 1,2) et millésimes plus légers (× 0,8).
// Concerne les rouges, sauf mention contraire (champ `couleurs`).
export const FACTEUR_GRAND_MILLESIME = 1.2;
export const FACTEUR_PETIT_MILLESIME = 0.8;
export const MILLESIMES = [
  { regions: ['Bordeaux'], couleurs: ['Rouge'],
    grands: [2000, 2005, 2009, 2010, 2015, 2016, 2018, 2019, 2020, 2022],
    petits: [2002, 2007, 2011, 2012, 2013, 2017, 2021] },
  { regions: ['Bordeaux'], couleurs: ['Moelleux / liquoreux', 'Blanc'], appellationsSeulement: ['sauternes', 'barsac'],
    grands: [2001, 2005, 2007, 2009, 2011, 2015, 2016, 2019],
    petits: [2012, 2013, 2017] },
  { regions: ['Bourgogne'], couleurs: ['Rouge'],
    grands: [2005, 2009, 2010, 2015, 2016, 2019, 2020, 2022],
    petits: [2004, 2007, 2011, 2013, 2021] },
  { regions: ['Rhône'], couleurs: ['Rouge'],
    grands: [2007, 2009, 2010, 2015, 2016, 2019, 2020],
    petits: [2002, 2008, 2013] },
];

// Effet des conditions de conservation (réglage de l'app) : multiplie toutes les durées.
export const CONSERVATION = [
  { id: 'cave', libelle: 'Cave enterrée ou armoire à vin (12-14 °C)', facteur: 1 },
  { id: 'cellier', libelle: 'Cellier, garage ou sous-sol non régulé', facteur: 0.85 },
  { id: 'piece', libelle: 'Pièce à vivre (18-22 °C)', facteur: 0.7 },
];
export const CONSERVATION_DEFAUT = 'cave';

// Mots retirés avant la recherche d'appellation.
export const MOTS_IGNORES = ['appellation', 'origine', 'controlee', 'protegee', 'aoc', 'aop', 'igp', 'mis en bouteille au chateau'];
