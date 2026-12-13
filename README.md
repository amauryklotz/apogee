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
2. Dans l'app : **Réglages > Scan d'étiquette**, collez la clé, touchez **Enregistrer**, puis **Tester la clé** (« Clé valide »).
3. Dans **Ajouter** (le « + »), touchez **Scanner l'étiquette** : l'iPhone propose de prendre une photo ou d'en choisir une. Vérifiez les champs préremplis (liseré doré = lu sur l'étiquette ; bordure pointillée grise « déduit, à vérifier » = déduit par l'IA : cépages, région, pays, couleur), corrigez si besoin, puis ajoutez à la cave ou aux souhaits.

La clé est stockée **uniquement sur l'iPhone** (`localStorage`). Elle n'est jamais exportée ni affichée. La photo est envoyée à Anthropic le temps de la lecture ; seule une miniature est gardée dans l'app. Le modèle utilisé se change en haut de `js/scan.js` (constante `MODELE`). Sans clé ou hors ligne, la saisie à la main reste possible.

Le bouton **Compléter les champs manquants** (formulaire d'ajout ou de modification, visible seulement si une clé est enregistrée) demande à Claude de déduire, à partir de ce qui est déjà saisi, les champs encore vides (appellation, région, pays, couleur, cépages). Les champs déjà remplis ne sont jamais modifiés ; le millésime, le domaine et la cuvée ne sont jamais déduits.

**Complétion automatique** : au démarrage et après chaque enregistrement d'un vin, les fiches auxquelles il manque cépages, région, pays ou couleur sont complétées en arrière-plan (15 vins au plus par démarrage, un appel facturé par vin, champs vides seulement). Les champs déduits sont marqués « déduit » sur la fiche ; les modifier à la main retire la mention. Interrupteur et bouton « Compléter maintenant » dans Réglages > Scan d'étiquette. Ça s'arrête à la première erreur de clé ou de crédit.

## Fenêtre de dégustation

Chaque vin affiche un statut : **En garde**, **Prêt à boire**, **À son apogée**, **À boire vite** ou **Passé**.

- **Estimation** : calculée sur l'appareil à partir de l'appellation, de son niveau (« grand cru classé », « 1er cru »…), du millésime et des conditions de conservation. Elle est toujours présentée comme une *estimation*, avec son explication. Les repères viennent de `js/garde.js` (ordres de grandeur d'usage courant, à adapter) ; le calcul est dans `js/estimation.js`.
- **Conservation** : Réglages > Conservation (cave, cellier, pièce à vivre). Une cave plus chaude raccourcit les durées estimées.
- **Fenêtre sourcée** : sur la fiche d'un vin, « Ajouter une fenêtre sourcée » (fiche du domaine, guide, critique…) avec la source, deux années, un lien et un extrait facultatifs. Une fenêtre sourcée remplace l'estimation pour le statut. Si plusieurs existent, l'app prend celle que vous avez marquée « référence », sinon Domaine, puis Guide ou critique, puis Autre.
- Dans **Cave** : filtres « Tous · À boire · En garde » et un bandeau quand des vins sont à boire vite.

## Plan de cave

1. **Réglages > Mes rangements > Ajouter un rangement** : nom, type, nombre d'étagères (1 à 40) et de bouteilles par étagère (1 à 60). « Personnaliser étagère par étagère » permet de régler chaque étagère. En haut du formulaire, le **catalogue** (marque puis modèle) remplit le nom, le type et les étagères d'après la fiche du fabricant ; tout reste modifiable. L'étagère 1 est celle du haut.
2. **Cave > Plan** : vos étagères vues de face. Chaque cercle est une place : plein (couleur du vin, ou statut), ou en pointillés (libre). Touchez une place libre pour y mettre une bouteille, une place occupée pour voir le vin, le déplacer (toucher une place libre le déplace, une place occupée échange les deux), le boire ou le retirer du plan.
3. Sur la fiche d'un vin, la section **Emplacements** liste les places (les toucher les met en évidence sur le plan) et permet de **placer** les bouteilles qui ne le sont pas encore.

Règles : une place ne contient qu'une bouteille, et un vin ne peut pas avoir plus de places que de bouteilles en cave. Si vous réduisez un rangement, les bouteilles hors limites deviennent « non placées » (après confirmation).
Le fichier `js/modeles-caves.js` contient le catalogue de modèles (marque, modèle, capacité, nombre de clayettes, lien vers la fiche du fabricant). Quand la répartition par étagère n'est pas connue, l'app répartit la capacité à parts égales et met le reste dans la dernière étagère (« Bas / zone de stockage ») : à ajuster. Les étagères très larges passent à la ligne sur le plan.

Largeur du plan : le champ **Bouteilles de front (largeur)** (1 à 20) fixe le nombre maximum de bouteilles par rangée et la taille des cercles, identiques pour toutes les étagères ; les bouteilles d'une étagère sont réparties en rangées égales et centrées (10 places, façade 7 : 5 + 5). Par défaut : 7. Les étagères sont toujours nommées « Étagère 1, 2… » de haut en bas, sauf si vous saisissez un nom.

## Statistiques et valeur de la cave

- L'onglet **Stats** donne le nombre de bouteilles, la valeur d'achat, la valeur de marché estimée et la plus-value, puis des barres par couleur, statut, région, appellation, cépage et millésime. Toucher une barre de région, d'appellation ou de cépage ouvre la cave filtrée.
- Le **prix d'achat** (par bouteille, facultatif) se saisit à l'ajout ou dans « Modifier ».
- Le **prix du marché** vient d'une recherche web faite par Claude (fiche vin > Valeur > « Estimer le prix du marché », ou Stats > « Estimer les prix manquants »). Il faut la clé API, et la **recherche web doit être activée** dans la console Anthropic. Chaque estimation lance jusqu'à 3 recherches web, facturées sur votre compte (10 $ les 1 000 recherches, plus la lecture des pages). Le résultat est une indication avec sa source et sa date, jamais une garantie.

## Sauvegarder ses données

Si l'app est supprimée de l'écran d'accueil, ou si Safari efface ses données, **les vins sont perdus**.
Pensez donc à **exporter régulièrement** (Réglages > Exporter mes données), par exemple une fois par mois, et à ranger le fichier `apogee-sauvegarde-AAAA-MM-JJ.json` dans iCloud Drive ou Fichiers.
Un rappel s'affiche dans Réglages si le dernier export date de plus de 30 jours.
Le fichier (format 3) contient aussi les photos, les rangements et positions, les prix et le réglage de conservation, mais **jamais la clé API**. Les sauvegardes des formats 1 et 2 restent importables.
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
- `js/rangements.js`, `js/vue-plan.js`, `js/vue-rangement.js`, `js/modeles-caves.js` (plan de cave) ; `js/stats.js`, `js/vue-stats.js`, `js/prix.js` (statistiques, prix).
- `js/scan.js` (scan d'étiquette, API Claude), `js/prefs.js` (réglages locaux : conservation, clé API).
- `js/vue-*.js` : un fichier par écran. `js/ui.js` : boîtes de dialogue et petits composants.
- `vendor/dexie.mjs`, `fonts/`, `icons/` : bibliothèque, polices et icônes embarquées (rien n'est chargé depuis Internet).
