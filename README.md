# Apogée — ma cave à vin virtuelle

Application web progressive (PWA) pour iPhone. Pas de serveur, pas d'étape de build : ce sont des fichiers statiques.
Les données (vins, cave, souhaits, historique) sont stockées **uniquement sur l'appareil** (IndexedDB).

## Publier sur GitHub Pages

1. Créez un dépôt **public** nommé `apogee` sur GitHub.
2. Déposez-y le contenu de ce dossier (le fichier `index.html` doit être à la racine du dépôt).
3. Dans le dépôt : **Settings > Pages > Build and deployment**, choisissez **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
4. Après une minute ou deux, l'app est disponible à l'adresse `https://<votre-pseudo>.github.io/apogee/`.

Toutes les adresses internes sont relatives : l'app fonctionne sous ce sous-chemin sans réglage.

### Publier une mise à jour

1. Modifiez vos fichiers.
2. Dans `sw.js`, changez le numéro du cache : `apogee-v1` devient `apogee-v2`, etc. (sinon les iPhone gardent l'ancienne version). Si vous ajoutez ou renommez un fichier, mettez aussi à jour la liste `FICHIERS`.
3. Dans `js/version.js`, changez le numéro de version affiché dans Réglages.
4. Envoyez le tout sur GitHub. À l'ouverture suivante, l'app affiche « Nouvelle version disponible — Recharger ».

## Installer sur l'iPhone

1. Ouvrez l'adresse de l'app dans **Safari** (pas dans une autre application).
2. Touchez **Partager** (le carré avec la flèche), puis **Sur l'écran d'accueil**.
3. Touchez **Ajouter**. L'icône Apogée apparaît : l'app s'ouvre en plein écran et fonctionne sans connexion.

## Sauvegarder ses données

Si l'app est supprimée de l'écran d'accueil, ou si Safari efface ses données, **les vins sont perdus**.
Pensez donc à **exporter régulièrement** (Réglages > Exporter mes données), par exemple une fois par mois, et à ranger le fichier `apogee-sauvegarde-AAAA-MM-JJ.json` dans iCloud Drive ou Fichiers.
Un rappel s'affiche dans Réglages si le dernier export date de plus de 30 jours.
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
- `js/vue-*.js` : un fichier par écran. `js/ui.js` : boîtes de dialogue et petits composants.
- `vendor/dexie.mjs`, `fonts/`, `icons/` : bibliothèque, polices et icônes embarquées (rien n'est chargé depuis Internet).
