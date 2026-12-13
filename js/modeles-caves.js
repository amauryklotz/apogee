// Catalogue de caves à vin : capacité et étagères d'après les sources indiquées (consultées le 13/12/2026).
// nbEtageres = nombre de clayettes annoncé par la source (la zone de stockage en vrac éventuelle n'est comptée que si la note le dit).
const B = 'https://www.boulanger.com/ref/';
const E = 'https://cdn.shopify.com/s/files/1/0579/6937/7479/files/';
const SM = 'https://www.smeg.com/fr/produits/';

export const MODELES_CAVES = [
  // ---------- Liebherr (Boulanger) ----------
  { marque: 'Liebherr', modele: 'WKV196', type: 'vieillissement', capacite: 196, nbEtageres: 4, source: B + '1189089', note: '4 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WKP196', type: 'vieillissement', capacite: 196, nbEtageres: 4, source: B + '1189066', note: '4 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WKV166', type: 'vieillissement', capacite: 166, nbEtageres: 4, source: B + '1189141', note: '4 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WKP142', type: 'vieillissement', capacite: 141, nbEtageres: 3, source: B + '1189068', note: '3 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WPbli 5231-20 GrandCru Selection', type: 'vieillissement', capacite: 229, nbEtageres: 5, source: B + '1189067', note: '5 clayettes classiques en bois (fiche Boulanger, réf. WPBLI5231-20).' },
  { marque: 'Liebherr', modele: 'WSbli 5231-20', type: 'vieillissement', capacite: 229, nbEtageres: 5, source: B + '1189222', note: '5 clayettes en hêtre amovibles (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WPgbi 7473', type: 'multi', capacite: 182, nbEtageres: 11, source: B + '1222903', note: '11 clayettes coulissantes en bois (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WSbsi 5252', type: 'multi', capacite: 155, nbEtageres: 8, source: B + '1239497', note: '8 clayettes en bois réglables (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'EWTgb 2383-26', type: 'encastrable', capacite: 51, nbEtageres: 5, source: B + '1209225', note: '5 clayettes coulissantes en bois dont 4 sur rails télescopiques ; cave polyvalente full intégrable (fiche Boulanger).' },
  { marque: 'Liebherr', modele: 'WK 201-21 Vinothek', type: 'vieillissement', capacite: 200, nbEtageres: 5, source: 'https://www.electromenager-compare.com/cave-a-vin-LIEWK201-LIEBHERR-WK-201.htm', note: '5 clayettes en bois. Modèle plus fabriqué. 200 bouteilles 75 cl (201 selon certains sites).' },

  // ---------- La Sommelière (Boulanger) ----------
  { marque: 'La Sommelière', modele: 'APOGEE255PVN', type: 'vieillissement', capacite: 254, nbEtageres: 6, source: B + '1227130', note: '6 clayettes en bois classiques (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'APOGEE200N', type: 'vieillissement', capacite: 189, nbEtageres: 5, source: B + '1227127', note: '5 clayettes en bois. Cas douteux : la fiche donne 189 bouteilles en caractéristiques mais 185 dans le texte descriptif ; 189 retenu.' },
  { marque: 'La Sommelière', modele: 'APOGEE150N', type: 'vieillissement', capacite: 147, nbEtageres: 4, source: B + '1227125', note: '4 clayettes classiques (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'APOGEE185DZPRO', type: 'vieillissement', capacite: 184, nbEtageres: 14, source: B + '1200108', note: '14 clayettes coulissantes, 2 zones de température (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'CLASSIC185', type: 'vieillissement', capacite: 185, nbEtageres: 7, source: B + '1231924', note: '7 clayettes en bois naturel amovibles (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'CLASSIC240', type: 'vieillissement', capacite: 237, nbEtageres: 7, source: B + '1241031', note: '7 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'PRO110N', type: 'vieillissement', capacite: 107, nbEtageres: 10, source: B + '1197568', note: '10 clayettes coulissantes en métal (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'PRO160DZN', type: 'multi', capacite: 152, nbEtageres: 15, source: B + '1197570', note: '15 clayettes coulissantes en métal ; cave polyvalente 2 zones (fiche Boulanger).' },
  { marque: 'La Sommelière', modele: 'MT150DZ', type: 'multi', capacite: 152, nbEtageres: 7, source: B + '1197566', note: '7 clayettes coulissantes en bois ; cave polyvalente (fiche Boulanger).' },

  // ---------- Climadiff (Boulanger) ----------
  { marque: 'Climadiff', modele: 'RESERVE200A', type: 'vieillissement', capacite: 203, nbEtageres: 4, source: B + '1241018', note: '4 clayettes classiques en bois (caractéristiques). Cas douteux : le texte descriptif parle de 4 clayettes en bois + 2 clayettes multiposition (6 au total).' },
  { marque: 'Climadiff', modele: 'RESERVE 300XL', type: 'vieillissement', capacite: 294, nbEtageres: 5, source: B + '1197933', note: '5 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Climadiff', modele: 'MILLESIME250B', type: 'vieillissement', capacite: 248, nbEtageres: 6, source: B + '1209027', note: '6 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Climadiff', modele: 'CUVEE18', type: 'vieillissement', capacite: 18, nbEtageres: 5, source: B + '9000921417', note: '5 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Climadiff', modele: 'CEPAGE52DZF', type: 'service', capacite: 52, nbEtageres: 4, source: B + '1223498', note: '4 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Climadiff', modele: 'CBU50DZBM', type: 'encastrable', capacite: 46, nbEtageres: 5, source: B + '1245309', note: 'Cave de service encastrable, 5 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Climadiff', modele: 'CBU51S2B', type: 'encastrable', capacite: 51, nbEtageres: 6, source: B + '1162553', note: 'Cave de service encastrable, 6 clayettes classiques en caractéristiques. Cas douteux : le texte descriptif parle de cinq clayettes en hêtre.' },
  { marque: 'Climadiff', modele: 'CBU18DZBM', type: 'encastrable', capacite: 18, nbEtageres: 4, source: B + '1245308', note: 'Cave de service encastrable, 4 clayettes classiques en bois (fiche Boulanger).' },

  // ---------- Avintage (Boulanger) ----------
  { marque: 'Avintage', modele: 'DIVA305', type: 'vieillissement', capacite: 294, nbEtageres: 5, source: B + '1223478', note: '5 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVU50PLATINUM', type: 'encastrable', capacite: 47, nbEtageres: 4, source: B + '1217457', note: '4 clayettes coulissantes en bois sur rails télescopiques ; cave de service (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVU51D82', type: 'encastrable', capacite: 44, nbEtageres: 6, source: B + '1230786', note: '6 clayettes en bois sur rails télescopiques. Cas douteux : le texte descriptif parle de 46 bouteilles ; 44 (caractéristiques) retenu.' },
  { marque: 'Avintage', modele: 'AVU31D88', type: 'encastrable', capacite: 18, nbEtageres: 5, source: B + '1230785', note: '5 clayettes en bois coulissantes et de présentation (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVI88PLATINUM', type: 'encastrable', capacite: 44, nbEtageres: 5, source: B + '1223475', note: '5 clayettes de présentation en bois ; cave de service 2 zones (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVI60F2FV', type: 'encastrable', capacite: 28, nbEtageres: 3, source: B + '1223958', note: '3 clayettes de présentation en bois ; cave de service 2 zones (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVI60PLATINUM', type: 'encastrable', capacite: 24, nbEtageres: 3, source: B + '1230788', note: '3 clayettes en bois coulissantes et de présentation ; 2 zones de température (fiche Boulanger).' },
  { marque: 'Avintage', modele: 'AVI45PLATINUM', type: 'encastrable', capacite: 21, nbEtageres: 2, source: B + '1230787', note: '2 clayettes en bois sur rails télescopiques (fiche Boulanger).' },

  // ---------- EuroCave (fiches PDF configuration Premium) ----------
  { marque: 'EuroCave', modele: 'V-Pure-L Premium', type: 'vieillissement', capacite: 182, nbEtageres: 14, source: E + 'V-PURE-L_PREMIUM_FR.pdf', note: '14 clayettes coulissantes fournies (accessoires de série, config Premium). Capacité max. format bordeaux tradition. Les clayettes de stockage/présentation sont des options non comptées.' },
  { marque: 'EuroCave', modele: 'S-Pure-L Premium', type: 'vieillissement', capacite: 182, nbEtageres: 14, source: E + 'S-PURE-L_PREMIUM_FR.pdf', note: '14 clayettes coulissantes fournies (config Premium). Clayettes de stockage/présentation en option, non comptées.' },
  { marque: 'EuroCave', modele: 'E-Pure-L Premium', type: 'vieillissement', capacite: 165, nbEtageres: 10, source: E + 'E-PURE-L_PREMIUM_FR.pdf', note: '10 clayettes coulissantes fournies (config Premium). Options non comptées.' },
  { marque: 'EuroCave', modele: 'D-Pure-L Premium', type: 'multi', capacite: 170, nbEtageres: 14, source: E + 'D-PURE-L_PREMIUM_FR.pdf', note: '13 clayettes coulissantes + 1 clayette de séparation. Type multi déduit de la clayette de séparation (non confirmé explicitement).' },
  { marque: 'EuroCave', modele: 'V-Pure-M Premium', type: 'vieillissement', capacite: 141, nbEtageres: 10, source: E + 'V-PURE-M_PREMIUM_FR.pdf', note: '10 clayettes coulissantes fournies (config Premium). Options non comptées.' },
  { marque: 'EuroCave', modele: 'V-Pure-S Premium', type: 'vieillissement', capacite: 74, nbEtageres: 5, source: E + 'V-PURE-S_PREMIUM_FR.pdf', note: '5 clayettes coulissantes fournies (config Premium). Options non comptées.' },

  // ---------- Haier ----------
  { marque: 'Haier', modele: 'HWS209GFH1', type: 'vieillissement', capacite: 209, nbEtageres: 5, source: B + '1232207', note: '5 clayettes en bois (fiche Boulanger).' },
  { marque: 'Haier', modele: 'HWS247GEH1', type: 'vieillissement', capacite: 247, nbEtageres: 5, source: B + '1210888', note: '5 clayettes coulissantes et de stockage en bois (fiche Boulanger).' },
  { marque: 'Haier', modele: 'HWS247FDU1', type: 'vieillissement', capacite: 247, nbEtageres: 5, source: B + '1196870', note: '5 clayettes classiques en bois (fiche Boulanger).' },
  { marque: 'Haier', modele: 'HWS84GA Wine Bank 50 Series 5', type: 'vieillissement', capacite: 84, nbEtageres: 7, source: B + '1143654', note: '7 clayettes coulissantes et de stockage en bois (fiche Boulanger).' },
  { marque: 'Haier', modele: 'HWS77GDAU1 Wine Bank 50 Series 7', type: 'vieillissement', capacite: 77, nbEtageres: 6, source: B + '1154162', note: '6 clayettes en hêtre coulissantes et de stockage ; 2 zones (fiche Boulanger).' },
  { marque: 'Haier', modele: 'HWS34GGH1', type: 'service', capacite: 34, nbEtageres: 5, source: B + '1208975', note: '5 clayettes en bois coulissantes et de stockage (fiche Boulanger).' },

  // ---------- Bosch (fabricant) ----------
  { marque: 'Bosch', modele: 'KWK36ABGA', type: 'multi', capacite: 199, nbEtageres: 8, source: 'https://www.bosch-home.fr/fr/product/le-froid/caves-a-vin/KWK36ABGA', note: '8 clayettes en bois sur rails télescopiques (la fiche indique aussi 4 clayettes ajustables et des clayettes-présentoirs, non ajoutées faute de précision sur leur recoupement). Deux zones.' },
  { marque: 'Bosch', modele: 'KWK16ABGB', type: 'multi', capacite: 44, nbEtageres: 3, source: 'https://www.bosch-home.fr/fr/product/KWK16ABGB', note: '3 clayettes en bois (fiche Bosch). Cas douteux : la fiche Boulanger annonce 5 clayettes en chêne.' },
  { marque: 'Bosch', modele: 'KUW21AHG0', type: 'encastrable', capacite: 44, nbEtageres: 5, source: 'https://media3.bsh-group.com/Documents/specsheet/fr-LU/KUW21AHG0.pdf', note: 'Cave sous plan. Cas douteux : la fiche indique 5 clayettes en données techniques mais 3 clayettes en bois en points forts.' },
  { marque: 'Bosch', modele: 'KUW20VHF0', type: 'encastrable', capacite: 21, nbEtageres: 4, source: 'https://media3.bsh-group.com/Documents/specsheet/fr-LU/KUW20VHF0.pdf', note: 'Cave sous plan. Cas douteux : 4 clayettes en données techniques mais 3 clayettes en bois en points forts.' },

  // ---------- Smeg (fabricant) ----------
  { marque: 'Smeg', modele: 'CVI338RX1', type: 'encastrable', capacite: 38, nbEtageres: 5, source: SM + 'CVI338RX1', note: '3 étagères extractibles sur rails télescopiques + 2 fixes, bois naturel.' },
  { marque: 'Smeg', modele: 'CVI638RN1', type: 'encastrable', capacite: 38, nbEtageres: 5, source: SM + 'CVI638RN1', note: '3 étagères extractibles + 2 fixes, bois naturel.' },
  { marque: 'Smeg', modele: 'CVI138RG', type: 'encastrable', capacite: 38, nbEtageres: 5, source: SM + 'CVI138RG', note: '3 étagères extractibles + 2 fixes, bois.' },
  { marque: 'Smeg', modele: 'CVI320XE1', type: 'encastrable', capacite: 20, nbEtageres: 3, source: SM + 'CVI320XE1', note: '2 étagères extractibles + 1 fixe, hêtre.' },
  { marque: 'Smeg', modele: 'CVI620TE1', type: 'encastrable', capacite: 20, nbEtageres: 3, source: SM + 'CVI620TE1', note: '2 étagères extractibles + 1 fixe, hêtre.' },
  { marque: 'Smeg', modele: 'CVI040BE1', type: 'encastrable', capacite: 40, nbEtageres: 6, source: SM + 'CVI040BE1', note: '4 extractibles + 1 extractible inclinable + 1 fixe = 6 ; la fiche ne donne pas de total.' },

  // ---------- Caviss ----------
  { marque: 'Caviss', modele: 'S229TACG', type: 'service', capacite: 29, nbEtageres: 5, source: B + '1222919', note: '5 clayettes classiques en bois ; 2 zones ; 29 bordelaises ou 24 bourgogne (fiche Boulanger).' },
  { marque: 'Caviss', modele: 'C2128GBE4', type: 'service', capacite: 128, nbEtageres: 8, source: 'https://www.darty.com/nav/achat/gros_electromenager/cave_vin-cave/cave_service/caviss_c2128gbe4.html', note: '7 clayettes en bois + 1 demi-clayette ; 2 zones (fiche Darty).' },
  { marque: 'Caviss', modele: 'S130GBE4', type: 'service', capacite: 30, nbEtageres: 4, source: 'https://www.u-techno.fr/media/8a/bf/60/1709829167/Fiche-technique-Cave-de-service-S130GBE4.pdf', note: '3 clayettes fixes + 1 demi-clayette (fiche technique du revendeur u-techno.fr).' },
  { marque: 'Caviss', modele: 'C1100GBE4', type: 'vieillissement', capacite: 100, nbEtageres: 7, source: 'https://u-techno.fr/media/52/4e/3a/1719879643/Fiche-technique-Cave-de-vieillissement-C1100GBE4.pdf', note: '6 clayettes fixes + 1 demi-clayette (fiche technique du revendeur u-techno.fr, type indiqué conservation).' },
  { marque: 'Caviss', modele: 'C252GBEG', type: 'multi', capacite: 52, nbEtageres: 5, source: 'https://www.vandenborre.be/fr/cave-a-vin/c252gbeg', note: '5 clayettes fixes et amovibles en bois ; cave polyvalente. Cas douteux : revendeur belge, produit indiqué non disponible.' },

  // ---------- Vinosphère (source : comparateur electromenager-compare.com) ----------
  { marque: 'Vinosphère', modele: 'VN18C', type: 'service', capacite: 18, nbEtageres: 5, source: 'https://www.electromenager-compare.com/cave-a-vin-VINVN18C-VINOSPHERE-VN18C.htm', note: '5 clayettes en métal (fil) ; sous plan. Source = comparateur, pas un revendeur.' },
  { marque: 'Vinosphère', modele: 'VN28C', type: 'service', capacite: 28, nbEtageres: 6, source: 'https://www.electromenager-compare.com/cave-a-vin-VINVN28C-VINOSPHERE-VN28C.htm', note: '6 clayettes en métal (fil). Source = comparateur, pas un revendeur.' },
  { marque: 'Vinosphère', modele: 'VINO 18K', type: 'service', capacite: 18, nbEtageres: 5, source: 'https://www.electromenager-compare.com/cave-a-vin-VINVINO18K-VINOSPHERE-VINO-18K.htm', note: '5 clayettes en métal (fil). Source = comparateur, pas un revendeur.' },
  { marque: 'Vinosphère', modele: 'VINO 28K', type: 'service', capacite: 28, nbEtageres: 6, source: 'https://www.electromenager-compare.com/cave-a-vin-VINVINO28K-VINOSPHERE-VINO-28K.htm', note: '6 clayettes en métal (fil). Source = comparateur, pas un revendeur.' },
];
