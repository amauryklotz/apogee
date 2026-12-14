# Apogée — ma cave à vin virtuelle

Application web progressive (PWA) pour iPhone. Pas de serveur, pas d'étape de build : ce sont des fichiers statiques.
Les données (vins, cave, envies, historique, photos d'étiquettes) sont stockées **uniquement sur l'appareil** (IndexedDB).

## Nouveautés 1.7.0

- **Sauvegarde complète.** Sur iPhone, supprimer l'app de l'écran d'accueil efface ses données (IndexedDB, localStorage, clé API). L'export reste au **format 3**, enrichi de champs facultatifs : un lecteur 1.6.x lit encore le fichier (il ignore les champs inconnus) et une sauvegarde sans ces champs s'importe toujours, donc pas de format 4.
- **`preferences`** : toutes les préférences non secrètes, par **liste blanche explicite** (`js/prefs.js`) : `apogee-conservation`, `apogee-plan-vue` (face / 3d), `apogee-plan3d-vides`, et par rangement `apogee-cote-<id>` (culs / cols), `apogee-projection-masquee-<id>`, `apogee-choix-modele-masque-<id>`. Exclus d'office : journal des erreurs, date du dernier export, marqueurs techniques, clé API, et toute future clé non déclarée. À l'import, clés inconnues et valeurs invalides sont écartées.
- **Clé API chiffrée, facultative** : case « Inclure ma clé API (protégée par un mot de passe) », décochée par défaut (mot de passe de 8 caractères minimum, confirmé). Web Crypto : PBKDF2-SHA-256 (310 000 itérations, sel de 16 octets), AES-GCM 256 bits (IV de 12 octets). L'export contient `cleApi: { v: 1, kdf: 'PBKDF2-SHA256', iterations, sel, iv, donnees }` en base64, jamais la clé en clair. Le mot de passe n'est ni stocké ni journalisé. Le chiffrement étant asynchrone, on chiffre d'abord, puis un bouton « Partager la sauvegarde » lance le partage iOS depuis un nouveau toucher. Code : `js/chiffrement.js`.
- **Import** (`js/restauration.js`) : si la sauvegarde contient `cleApi`, « Restaurer aussi la clé API » demande le mot de passe ; « Mot de passe incorrect » permet de réessayer, « Ignorer » importe le reste sans la clé.
- **Restauration au premier lancement** : quand l'app est vide (aucun vin, rangement ni envie), Mes vins et la Cave proposent « Restaurer une sauvegarde » à côté de « Ajouter un vin ».
- Textes d'aide dans Réglages > Technique > Sauvegarde (avertissement avant suppression de l'app, conseil Fichiers > iCloud Drive).

## Nouveautés 1.6.1

- **Nouvelle couleur de charte : Rubis #9B1B3A**, plus vif, à la place du Bordeaux #6B1A2B. La teinte sombre associée (toasts, + appuyé, texte) passe de la Lie de vin #3A0D18 à **Lie de vin #4E0E1D** (même teinte, environ 18 % de luminosité). Les ombres, fonds translucides et la barre « À boire vite » de la frise sont recalculés ; le thème du navigateur (`theme-color`, manifeste), la vignette, les barres de statistiques, la vue 3D, le logo et les icônes de l'écran d'accueil suivent. Contrastes : Rubis sur ivoire 7,6:1, blanc sur Rubis 8,0:1, ivoire sur Lie de vin 14,1:1. **Sur iPhone**, iOS ne renouvelle souvent l'icône d'une app déjà installée qu'après l'avoir supprimée de l'écran d'accueil puis ajoutée de nouveau.

## Nouveautés 1.6.0

- **Le + ouvre directement l'appareil photo** (caméra arrière), depuis n'importe quel onglet, sans menu à trois choix. La photo prise lance aussitôt le scan sur l'écran d'ajout (progression, formulaire prérempli, « Ajouter à la cave / à mes envies »). Si on annule la caméra, l'écran d'ajout s'ouvre avec le formulaire et les actions discrètes « Reprendre une photo », « Choisir dans la photothèque » (input sans `capture`) et la saisie manuelle. Sans clé API, le + ouvre le formulaire manuel avec le lien « Ajoutez une clé API pour scanner les étiquettes ». Code : `js/camera.js`.
- **Scan plus fiable** : `max_tokens` passé à 2048 (scan) et 1024 (complétion) ; réponse tronquée ou JSON invalide : une nouvelle tentative avec « uniquement le JSON » et `max_tokens` doublé ; JSON toléré avec texte autour ou clôture ```json ; une nouvelle tentative automatique après 1,5 s sur 429, 529, 500, 502, 503, 504, réseau ou délai (60 s par appel), jamais sur 400 ou 401 ; image : repli `<img>` si `createImageBitmap` échoue, avertissement si la photo fait moins de 600 px.
- **Messages précis** (clé invalide, crédit épuisé, serveur surchargé, délai dépassé, pas de réseau, réponse incomplète, étiquette illisible), chacun avec « Réessayer » (même photo) et « Saisir à la main ». « Étiquette illisible » ne s'affiche plus que si la réponse est un JSON valide sans domaine, cuvée ni appellation.
- **Journal des erreurs** (Réglages > Technique > « Journal des erreurs de scan ») : 30 dernières erreurs dans `localStorage` (`apogee-journal-scan`) avec date, étape, code HTTP, type, message court, taille de l'image envoyée, `stop_reason` et durée ; jamais la clé ni l'image. Boutons « Copier le journal » et « Vider ». Code : `js/journal.js`.

## Nouveautés 1.5.1

- **Vignette de remplacement** : quand un vin n'a pas de photo, un rectangle sobre aux coins arrondis, teinté selon la couleur du vin et orné d'une bouteille au trait, remplace l'ancien point de couleur (Mes vins, Mes envies, Historique). L'Historique affiche aussi la vraie miniature quand elle existe.

## Nouveautés 1.5.0

- **Nouvel onglet Vins**, qui remplace Souhaits dans la barre du bas (Cave, Vins, +, Stats, Réglages). Un contrôle segmenté en haut propose **Historique · Mes vins · Mes envies** ; toucher l'onglet Vins ouvre toujours **Mes vins**.
  - **Mes vins** (`#/vins`) : la liste de la cave, avec recherche, filtres et tri. Le bouton retour d'une fiche ramène au sous-onglet d'origine, avec la recherche et le filtre.
  - **Historique** (`#/vins/historique`) : toutes les bouteilles bues, de la plus récente à la plus ancienne, regroupées par mois, avec la date, la couleur, le vin et la note de dégustation. Toucher une ligne ouvre la fiche du vin, même s'il n'en reste plus en cave. Un total indique le nombre de bouteilles bues et « dont X ce mois-ci ».
  - **Mes envies** (`#/vins/envies`) : les vins que l'on aimerait acheter (ex-« Souhaits »). Les anciennes adresses `#/souhaits` redirigent ici. Le nom de la table (`souhaits`) et le format d'export ne changent pas.
- **Cave = le plan** : l'onglet Cave affiche directement le plan (plus de sélecteur Liste / Plan). La liste est dans Vins > Mes vins ; l'ancienne adresse `#/cave/plan` mène à `#/cave`.
- Les statistiques ouvrent maintenant Mes vins avec la recherche préremplie.

## Nouveautés 1.4.0

- **Vue 3D du plan** : dans Cave, le sélecteur propose « Face · 3D ». Le rangement s'affiche en 3D (Three.js), que l'on fait pivoter et zoomer au doigt. **Elle exige iOS 16.4 ou plus**, car elle repose sur un import map (`<script type="importmap">`) ; sur un iOS plus ancien, la vue de face reste disponible. Le code est dans `js/vue-plan3d.js` et `css/plan3d.css`.
- **Fiche vin enrichie** : nouveaux champs degré d'alcool, contenance, classement, élevage, certification, température de service et accords mets-vins. Le scan les lit sur l'étiquette (la température et les accords sont déduits) et ne remplit plus « Notes ». « Actualiser » et le bouton groupé de complétion déduisent aussi la température, les accords et le degré ; les fiches déjà complétées redeviennent candidates une fois. La fiche n'affiche plus « Notes » (le champ reste dans le formulaire, tout en bas).
- **Statistiques en proportion du total** : chaque barre indique « n · x % » (part du nombre total de bouteilles) et a un contour contrasté.
- **Licence de Three.js** : Three.js 0.180.0 est embarqué dans `vendor/` (`three.module.min.js`, `three.core.min.js`, `OrbitControls.js`) sous licence MIT ; le texte de la licence est dans `vendor/three-LICENSE.txt`.

## Publier sur GitHub Pages

1. Créez un dépôt **public** nommé `apogee` sur GitHub.
2. Déposez-y le contenu de ce dossier (le fichier `index.html` doit être à la racine du dépôt).
3. Dans le dépôt : **Settings > Pages > Build and deployment**, choisissez **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
4. Après une minute ou deux, l'app est disponible à l'adresse `https://<votre-pseudo>.github.io/apogee/`.

Toutes les adresses internes sont relatives : l'app fonctionne sous ce sous-chemin sans réglage.

### Publier une mise à jour

1. Modifiez vos fichiers.
2. Dans `sw.js`, changez le numéro du cache : `apogee-v3` devient `apogee-v4`, etc. (sinon les iPhone gardent l'ancienne version). Si vous ajoutez ou renommez un fichier, mettez aussi à jour la liste `FICHIERS`.
3. Dans `js/version.js`, changez le numéro de version affiché dans Réglages.
4. Envoyez le tout sur GitHub. À l'ouverture suivante, l'app affiche « Nouvelle version disponible — Recharger ».

## Installer sur l'iPhone

1. Ouvrez l'adresse de l'app dans **Safari** (pas dans une autre application).
2. Touchez **Partager** (le carré avec la flèche), puis **Sur l'écran d'accueil**.
3. Touchez **Ajouter**. L'icône Apogée apparaît : l'app s'ouvre en plein écran et fonctionne sans connexion.

## Scanner une étiquette (clé API Claude)

Le scan envoie la photo de l'étiquette à l'API de Claude (Anthropic), qui la lit et préremplit le formulaire. Il faut une **clé API** personnelle :

1. Créez une clé sur https://console.anthropic.com/ (section « API keys »). Chaque scan est **facturé sur votre compte** Anthropic.
2. Dans l'app : **Réglages > Technique > Clé API**, collez la clé, touchez **Enregistrer**, puis **Tester la clé** (« Clé valide »).
3. Dans **Ajouter** (le « + »), touchez **Scanner l'étiquette** : l'iPhone propose de prendre une photo ou d'en choisir une. Vérifiez les champs préremplis (liseré doré = lu sur l'étiquette ; bordure pointillée grise « déduit, à vérifier » = déduit par l'IA : cépages, région, pays, couleur), corrigez si besoin, puis ajoutez à la cave ou aux souhaits.

La clé est stockée **uniquement sur l'iPhone** (`localStorage`). Elle n'est jamais exportée ni affichée. La photo est envoyée à Anthropic le temps de la lecture ; seule une miniature est gardée dans l'app. Le modèle utilisé se change en haut de `js/scan.js` (constante `MODELE`). Sans clé ou hors ligne, la saisie à la main reste possible.

Le bouton **Compléter les champs manquants** (formulaire d'ajout ou de modification, visible seulement si une clé est enregistrée) demande à Claude de déduire, à partir de ce qui est déjà saisi, les champs encore vides (appellation, région, pays, couleur, cépages). Les champs déjà remplis ne sont jamais modifiés ; le millésime, le domaine et la cuvée ne sont jamais déduits.

**Complétion à la demande** (jamais automatique, aucun appel ne part sans action de votre part) : sur la fiche d'un vin, **Actualiser** complète d'abord les champs vides (cépages, région, pays, couleur), puis cherche le prix du marché. Les champs déduits portent la mention « déduit » ; les modifier à la main la retire. **Réglages > Complétion des fiches > Compléter maintenant les fiches incomplètes** traite toutes les fiches incomplètes d'un coup (confirmation, un appel facturé par vin). Arrêt à la première erreur de clé ou de crédit.

## Fenêtre de dégustation

Chaque vin affiche un statut : **En garde**, **Prêt à boire**, **À son apogée**, **À boire vite** ou **Passé**.

- **Estimation** : calculée sur l'appareil à partir de l'appellation, de son niveau (« grand cru classé », « 1er cru »…), du millésime et des conditions de conservation. Elle est toujours présentée comme une *estimation*, avec son explication. Les repères viennent de `js/garde.js` (ordres de grandeur d'usage courant, à adapter) ; le calcul est dans `js/estimation.js`.
- **Conservation** : Réglages > Ma cave > Conservation (cave, cellier, pièce à vivre). Une cave plus chaude raccourcit les durées estimées.
- **Fenêtre sourcée** : sur la fiche d'un vin, « Ajouter une fenêtre sourcée » (fiche du domaine, guide, critique…) avec la source, deux années, un lien et un extrait facultatifs. Une fenêtre sourcée remplace l'estimation pour le statut. Si plusieurs existent, l'app prend celle que vous avez marquée « référence », sinon Domaine, puis Guide ou critique, puis Autre.
- Dans **Vins > Mes vins** : filtres « Tous · À boire · En garde » et un bandeau quand des vins sont à boire vite.

## Plan de cave

1. **Réglages > Ma cave > Mes rangements > Ajouter un rangement** : nom, type, nombre d'étagères (1 à 40) et de bouteilles par étagère (1 à 60). « Personnaliser étagère par étagère » permet de régler chaque étagère. En haut du formulaire, le **catalogue** (marque puis modèle) remplit le nom, le type et les étagères d'après la fiche du fabricant ; tout reste modifiable. L'étagère 1 est celle du haut.
2. **Cave** : vos étagères vues de face. Chaque cercle est une place : plein (couleur du vin, ou statut), ou en pointillés (libre). Touchez une place libre pour y mettre une bouteille, une place occupée pour voir le vin, le déplacer (toucher une place libre le déplace, une place occupée échange les deux), le boire ou le retirer du plan.
3. Sur la fiche d'un vin, la section **Emplacements** liste les places (les toucher les met en évidence sur le plan) et permet de **placer** les bouteilles qui ne le sont pas encore.

Règles : une place ne contient qu'une bouteille, et un vin ne peut pas avoir plus de places que de bouteilles en cave. Si vous réduisez un rangement, les bouteilles hors limites deviennent « non placées » (après confirmation).
Le fichier `js/modeles-caves.js` contient le catalogue de modèles (marque, modèle, capacité, nombre de clayettes, lien vers la fiche du fabricant). Quand la répartition par étagère n'est pas connue, l'app répartit la capacité à parts égales et met le reste dans la dernière étagère (« Bas / zone de stockage ») : à ajuster. Les étagères très larges passent à la ligne sur le plan.

Largeur du plan : le champ **Bouteilles de front (largeur)** (1 à 20) fixe le nombre maximum de bouteilles par rangée et la taille des cercles, identiques pour toutes les étagères ; les bouteilles d'une étagère sont réparties en rangées égales et centrées (10 places, façade 7 : 5 + 5). Par défaut : 7. Les étagères sont toujours nommées « Étagère 1, 2… » de haut en bas, sauf si vous saisissez un nom.

**Disposition tête-bêche** : dans le formulaire d'un rangement, choisissez « Tête-bêche » pour décrire des clayettes où les bouteilles alternent cul et col, avec des couches superposées (« Bouteilles par couche » et « Couches superposées »). Place `p` : couche = p ÷ bouteilles par couche (0 = en bas), rang `i` = p modulo bouteilles par couche ; `i` pair = cul, impair = col. Le plan affiche en grands cercles le côté choisi (Côté culs / Côté cols, mémorisé par rangement) et en petits cercles le côté opposé. Pour une armoire Liebherr WK 201-21 déjà créée en grille, un bandeau propose la disposition mesurée (5 étagères, 3 couches de 8 : 4 culs + 4 cols).

**Modèle d'un rangement existant** : dans « Modifier le rangement », les menus Marque et Modèle sont préremplis avec le modèle d'origine. Choisir un modèle applique sa configuration (disposition, bouteilles par couche, couches, nombre d'étagères, base) après une confirmation qui annonce combien de bouteilles deviendraient non placées ; les numéros de place existants sont conservés quand la place existe encore. Sur le plan, un rangement en grille sans modèle affiche un bandeau discret et masquable « Votre cave est dans le catalogue ? Choisir son modèle ».

**Base de la cave** : l'interrupteur « La base de la cave accueille aussi des bouteilles » ajoute une dernière étagère (`base: true`, nommée « Base »), avec ses propres bouteilles par couche et couches (ou ses propres places en grille). Elle s'affiche toujours tout en bas du plan, avec un cadre en pointillés dorés, et compte dans les places, les culs et cols. Dans le catalogue, l'entrée peut porter `base: { parCouche, couches }` (WK 201-21 : 8 x 4, défini une seule fois en haut de `js/modeles-caves.js`). Le champ est facultatif dans l'export (format 3).

## Statistiques et valeur de la cave

- L'onglet **Stats** donne le nombre de bouteilles, la valeur d'achat, la valeur de marché estimée et la plus-value, puis des barres par couleur, statut, région, appellation, cépage et millésime. Toucher une barre de région, d'appellation ou de cépage ouvre Vins > Mes vins filtré.
- Le **prix d'achat** (par bouteille, facultatif) se saisit à l'ajout ou dans « Modifier ».
- Le **prix du marché** vient d'une recherche web faite par Claude (fiche vin > Valeur > « Estimer le prix du marché », ou Stats > « Estimer les prix manquants »). Il faut la clé API, et la **recherche web doit être activée** dans la console Anthropic. Chaque estimation lance jusqu'à 3 recherches web, facturées sur votre compte (10 $ les 1 000 recherches, plus la lecture des pages). Le résultat est une indication avec sa source et sa date, jamais une garantie.

## Sauvegarder ses données

Si l'app est supprimée de l'écran d'accueil, ou si Safari efface ses données, **les vins sont perdus**.
Pensez donc à **exporter régulièrement** (Réglages > Technique > Sauvegarde > Exporter mes données), par exemple une fois par mois, et à ranger le fichier `apogee-sauvegarde-AAAA-MM-JJ.json` dans iCloud Drive ou Fichiers.
Un rappel s'affiche dans Réglages si le dernier export date de plus de 30 jours.
Le fichier (format 3) contient aussi les photos, les rangements et positions, les prix et les préférences (voir 1.7.0). La clé API n'y figure que si vous cochez l'option, **chiffrée par mot de passe**, jamais en clair. Les sauvegardes des formats 1 et 2 restent importables.
Pour restaurer : Réglages > Technique > Sauvegarde > Importer une sauvegarde.

## Tester en local

```
cd apogee-app
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000/ (le service worker fonctionne sur `localhost`).

## Structure

- `index.html`, `manifest.webmanifest`, `sw.js` : page, manifeste d'installation, mode hors-ligne.
- `css/` : styles et déclaration des polices.
- `js/main.js` : navigation (`#/cave` = plan, `#/vins`, `#/vins/historique`, `#/vins/envies`, `#/ajouter`, `#/vin/12`, `#/modifier/12`, `#/reglages`) et redirections des anciennes adresses ; `js/nav.js` mémorise l'écran d'origine d'une fiche.
- `js/db.js` : base de données (Dexie) et toutes les opérations sur les vins.
- `js/garde.js` (table de référence), `js/estimation.js` (calcul de la fenêtre), `js/frise.js` (frise).
- `js/rangements.js`, `js/vue-plan.js`, `js/vue-rangement.js`, `js/modeles-caves.js` (plan de cave) ; `js/stats.js`, `js/vue-stats.js`, `js/prix.js` (statistiques, prix).
- `js/scan.js` (scan d'étiquette, API Claude), `js/prefs.js` (réglages locaux : conservation, clé API).
- `js/vue-vins.js` (Mes vins, Mes envies, sélecteur des sous-onglets) et `js/vue-historique.js` (Historique) : écran Vins.
- `js/vue-*.js` : un fichier par écran. `js/ui.js` : boîtes de dialogue et petits composants.
- `js/vue-plan3d.js`, `css/plan3d.css` : vue 3D du plan.
- `vendor/dexie.mjs`, `vendor/three*.js`, `vendor/OrbitControls.js` (Three.js, licence MIT : `vendor/three-LICENSE.txt`), `fonts/`, `icons/` : bibliothèque, polices et icônes embarquées (rien n'est chargé depuis Internet).
