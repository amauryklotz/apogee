# Apogée — ma cave à vin virtuelle

Application web progressive (PWA) pour iPhone. Pas de serveur, pas d'étape de build : ce sont des fichiers statiques.
Les données (vins, cave, souhaits, historique, photos d'étiquettes) sont stockées **uniquement sur l'appareil** (IndexedDB).

## Publier sur GitHub Pages

1. Créez un dépôt **public** nommé `apogee` sur GitHub.
2. Déposez-y le contenu de ce dossier (le fichier `index.html` doit être à la racine du dépôt).
3. Dans le dépôt : **Settings > Pages > Build and deployment**, choisissez **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
4. Après une minute ou deux, l'app est disponible à l'adresse `https://<votre-pseudo>.github.io/apogee/`.

Toutes les adresses internes sont relatives : l'app fonctionne sous ce sous-chemin sans réglage.

### Publier une mise à jour

1. Modifiez vos fichiers.
2. Dans `sw.js`, changez le numéro du cache : `apogee-v2` devient `apogee-v3`, etc. (sinon les iPhone gardent l'ancienne version). Si vous ajoutez ou renommez un fichier, mettez aussi à jour la liste `FICHIERS`.
3. Dans `js/version.js`, changez le numéro de version affiché dans Réglages.
4. Envoyez le tout sur GitHub. À l'ouverture suivante, l'app affiche « Nouvelle version disponible — Recharger ».

## Installer sur l'iPhone

1. Ouvrez l'adresse de l'app dans **Safari** (pas dans une autre application).
2. Touchez **Partager** (le carré avec la flèche), puis **Sur l'écran d'accueil**.
3. Touchez **Ajouter**. L'icône Apogée apparaît : l'app s'ouvre en plein écran et fonctionne sans connexion.

## Scanner une étiquette (clé API Claude)

Le scan envoie la photo de l'étiquette à l'API de Claude (Anthropic), qui la lit et préremplit le formulaire. Il faut une **clé API** personnelle :

1. Créez une clé sur https://console.anthropic.com/ (section « API keys »). Chaque scan est **facturé sur votre compte** Anthropic.
2. Dans l'app : **Réglages > Scan d'étiquette**, collez la clé, touchez **Enregistrer**, puis **Tester la clé** (« Clé valide »).
3. Dans **Ajouter** (le « + »), touchez **Scanner l'étiquette** : l'iPhone propose de prendre une photo ou d'en choisir une. Vérifiez les champs préremplis (marqués d'un liseré doré), corrigez si besoin, puis ajoutez à la cave ou aux souhaits.

La clé est stockée **uniquement sur l'iPhone** (`localStorage`). Elle n'est jamais exportée ni affichée. La photo est envoyée à Anthropic le temps de la lecture ; seule une miniature est gardée dans l'app. Le modèle utilisé se change en haut de `js/scan.js` (constante `MODELE`). Sans clé ou hors ligne, la saisie à la main reste possible.

## Fenêtre de dégustation

Chaque vin affiche un statut : **En garde**, **Prêt à boire**, **À son apogée**, **À boire vite** ou **Passé**.

- **Estimation** : calculée sur l'appareil à partir de l'appellation, de son niveau (« grand cru classé », « 1er cru »…), du millésime et des conditions de conservation. Elle est toujours présentée comme une *estimation*, avec son explication. Les repères viennent de `js/garde.js` (ordres de grandeur d'usage courant, à adapter) ; le calcul est dans `js/estimation.js`.
- **Conservation** : Réglages > Conservation (cave, cellier, pièce à vivre). Une cave plus chaude raccourcit les durées estimées.
- **Fenêtre sourcée** : sur la fiche d'un vin, « Ajouter une fenêtre sourcée » (fiche du domaine, guide, critique…) avec la source, deux années, un lien et un extrait facultatifs. Une fenêtre sourcée remplace l'estimation pour le statut. Si plusieurs existent, l'app prend celle que vous avez marquée « référence », sinon Domaine, puis Guide ou critique, puis Autre.
- Dans **Cave** : filtres « Tous · À boire · En garde » et un bandeau quand des vins sont à boire vite.

## Sauvegarder ses données

Si l'app est supprimée de l'écran d'accueil, ou si Safari efface ses données, **les vins sont perdus**.
Pensez donc à **exporter régulièrement** (Réglages > Exporter mes données), par exemple une fois par mois, et à ranger le fichier `apogee-sauvegarde-AAAA-MM-JJ.json` dans iCloud Drive ou Fichiers.
Un rappel s'affiche dans Réglages si le dernier export date de plus de 30 jours.
Le fichier (format 2) contient aussi les photos et le réglage de conservation, mais **jamais la clé API**. Les sauvegardes du format 1 (version 1.0) restent importables.
Pour restaurer : Réglages > Importer une sauvegarde.

## Tester en local

```
cd apogee-app
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000/ (le service worker fonctionne sur `localhost`).

## Structure

- `index.html`, `manifest.webmanifest`, `sw.js` : page, manifeste d'installation, mode hors-ligne.
- `css/` : styles et déclaration des polices.
- `js/main.js` : navigation (`#/cave`, `#/souhaits`, `#/ajouter`, `#/vin/12`, `#/modifier/12`, `#/reglages`).
- `js/db.js` : base de données (Dexie) et toutes les opérations sur les vins.
- `js/garde.js` (table de référence), `js/estimation.js` (calcul de la fenêtre), `js/frise.js` (frise).
- `js/scan.js` (scan d'étiquette, API Claude), `js/prefs.js` (réglages locaux : conservation, clé API).
- `js/vue-*.js` : un fichier par écran. `js/ui.js` : boîtes de dialogue et petits composants.
- `vendor/dexie.mjs`, `fonts/`, `icons/` : bibliothèque, polices et icônes embarquées (rien n'est chargé depuis Internet).
