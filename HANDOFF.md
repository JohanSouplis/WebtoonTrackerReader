# Handoff : version 1.3.0 pour le Chrome Web Store (2026-12-24)

## Où on en est

Le Chrome Web Store affiche encore la 1.2.1. Le manifeste de `main` est en 1.3.0 (`ecdde77`). La branche `claude/project-thread-3jtbxs` part de `3dabc25` : elle ajoute la CI (`.github/workflows/ci.yml` : build, tests Jest, scénarios d'interface), passe les références de `verify/baseline/` en 1.3.0 et stabilise le scénario « escape cancels a rename », qui tapait avant que le champ ait le focus.

Vérifié le 2026-12-24 : build de production, 792 tests Jest, 46 scénarios d'interface. Dans un vrai Chromium, réseau simulé : une bibliothèque créée par la 1.2.1 (chapitre, favori, note) est conservée après le passage à la 1.3.0, et le chapitre suivant lu met la ligne à jour. Non vérifié : vrais sites, notifications, synchronisation entre appareils.

**Ne pas envoyer `ExtensionTrackerScan/Extension_1.3.0.zip` tel quel.** Cette archive date du 26/10 et contient encore les anciennes adresses Discord. La refaire après les deux travaux ci-dessous.

## Ce qui reste à faire, dans l'ordre

1. Fusionner la protection des accès Discord (pull request 1). Absente de `main` au 2026-12-24. Les messages de l'extension passeront par un relais vers un dépôt GitHub privé, et non plus vers Discord ; branchement en cours, à vérifier avant de refaire l'archive.
2. Fusionner la mise en règle de la confidentialité (accord et politique). Absente de `main` au 2026-12-24.
3. Refaire l'archive depuis `main` à jour, dans `ExtensionTrackerScan/` : `npm ci && npm run build && npm run publish`. Vérifier qu'elle ne contient plus d'adresse de webhook : `unzip -p Extension_1.3.0.zip '*.js' | grep -c 'discord.com/api/webhooks'` doit afficher 0.
4. Johan fait les essais dans un vrai Chrome, puis envoie l'archive depuis son compte développeur. Lui seul peut publier.

## Ce qui est livré sur `main`

- **Méthode.** pstack (portage Claude Code `@jiroamato/pstack` 0.19.0) dans `.claude/`, standards de code dans `ExtensionTrackerScan/docs/standards/` (font autorité sur le code).
- **Architecture.** Core sans framework (use-cases, ports, gateways), front Angular en atomic design, UI « Night Reader ».
- **Reconnaissance des pages.** Catalogue + parseur générique fondé sur l'accord entre signaux de page (titre, og, h1, fil d'Ariane, JSON-LD, texte, images).
- **Identité de série.** `SeriesKey`, alias, fusion au chargement, « Renommer » et « Fusionner avec… » dans la bibliothèque.
- **Confirmation des nouvelles séries.** Sur un site non fiable, une nouvelle série attend la confirmation du lecteur. Un site devient fiable après 3 séries ajoutées sans correction ; 2 refus d'affilée l'ignorent.
- **Nouveaux chapitres.** Vérification des favoris (« Follow ») dans le navigateur, sans serveur : flux RSS, page de la série, URL N+1 calibrée. Badge, notifications optionnelles.
- **Couvertures** en miniatures locales, **demande de note** de l'extension, **diagnostics anonymes** vers Discord (résumé quotidien, erreurs dédoublonnées), **écran About**.

## Chiffres mesurés

| Mesure | Résultat |
|---|---|
| Parseur, sites déjà vus (`eval:parser`, train) | 294/316 pages faisables exactes, 0 de travers |
| Parseur, sites jamais vus (lot scellé n°3, tour 4) | 59,7 % exactes, environ 20 % des pages reconnues mal titrées |
| Ajouts automatiques de travers avec la confirmation (`eval:trust`, lot n°3) | 0 |
| Nouveaux chapitres (`eval:new-chapters`) | 98,2 % de réponses justes, 0 fausse alerte |
| Identité de série (`eval:identity`) | précision 98,1 %, rappel 48,2 % |

Conclusion de la boucle « viser 100 % » : des règles écrites à la main plafonnent sur des sites inconnus. La précision dans la bibliothèque vient de la confirmation, pas du parseur. Journal : `.scratch/run-100.tsv` (non versionné).

## Ce qu'on attend de Johan, avant la publication

1. **Supprimer les deux anciens webhooks Discord.** Leurs jetons sont publics dans l'historique du dépôt et dans les versions publiées. Pas de nouveau webhook à créer : voir l'étape 1 ci-dessus. Tant que la 1.3.0 n'est pas publiée, la 1.2.1 installée chez les lecteurs perd ses envois dès la suppression.
2. **Politique de confidentialité sur la fiche Chrome Web Store.** L'extension lit l'historique et envoie des diagnostics ; la fiche déclare aujourd'hui ne rien collecter.
3. Décisions déjà prises : nom du manifeste inchangé, diagnostics activés par défaut, badge conservé quand les vérifications sont sur Off, IA de Chrome non intégrée.

## Pistes suivantes

- **Nettoyage déterministe des titres** : suffixes de langue (« Solo Leveling DE »), « Online Free », « (MANGA) - RAW », « Next Chap N », « Arc Elbaf | One Piece ». Le tour 5 du parseur (branche locale `hillclimb-round5`, 63cfb73, non poussée) en contient une partie mais a deux régressions en historique : chapitre lu « 2020 » au lieu de 20 depuis l'URL, et numéro pris dans un fragment d'URL (`#/chapter-26`). Juger tout nouveau tour sur un lot scellé neuf.
- **Gemini Nano écarté** : sur 302 cartes à confirmer, trois modèles ouverts de taille comparable abîment plus de titres qu'ils n'en corrigent (au mieux 25 corrigés contre 28 abîmés).
- **Limite connue** : si le parseur prend le chapitre d'une autre série pour une série déjà suivie, la ligne avance quand même (cas vitruyen1 du lot n°2).
- Petits suivis : `index.html` demande `favicon.ico`, qui est livré dans `public/`, donc l'onglet n'a pas d'icône ; le filtre par titre ne cherche pas dans les alias ; la tuile d'initiales affiche « L( » pour un titre avec parenthèse.

## Données restées dans l'ancien conteneur

Les lots scellés n°1 et n°2 sont versionnés (`eval/parser/captures/sealed-1.json`, `sealed-2.json`). Le lot n°3 (`/tmp/sealed3/`), les scripts de capture et de jugement (`/tmp/sealed*/tools/`, `/tmp/judge*/`) et la page de test Gemini Nano (`/tmp/chrome-ai/nano-eval.html`) n'existaient que dans le conteneur d'octobre : les considérer comme perdus. De même, les branches locales `hillclimb-round3`, `hillclimb-round5` et `chrome-ai-titles` n'ont pas été poussées.

## Pour reprendre

Depuis `ExtensionTrackerScan/` : `npx jest --maxWorkers=2`, `npm run verify:build`, `npm run verify:ui`, `npm run eval:parser`, `npm run eval:identity`, `npm run eval:new-chapters`, `npm run eval:trust -- <lots scellés>`. La CI lance les trois premiers sur chaque pull request et sur `main`.

Pièges : dans un conteneur Claude, préfixer `verify:ui` par `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. Le numéro de version figure dans quatre références de `verify/baseline/` : les changer avec le manifeste.
