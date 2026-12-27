# Handoff : version 1.4.0 pour le Chrome Web Store (2026-12-27)

## Où on en est

La 1.3.2 est publiée sur le Store. La 1.4.0 y ajoute MyAnimeList, la lecture de weebcentral.com et de mangaleknet.com, la fin des signalements de pages MangaDex encore en chargement, et Angular 22.

Vérifié le 2026-12-27 : build de production, 1156 tests Jest, 53 scénarios d'interface, 7 parcours de l'extension construite. Avec l'archive, dans Chromium et réseau simulé : mise à jour depuis la 1.3.2, bibliothèque (chapitre, favori, note) conservée, accord redemandé, rien de suivi avant la réponse, suivi repris après, aucun nouvel avertissement de permission. Non vérifié : vrais sites, notifications, synchronisation entre appareils. Ces chiffres valent pour l'archive 1.4.0 ; ceux de `main` sont dans la CI.

L'archive se construit depuis `main` à jour, dans `ExtensionTrackerScan/` : `npm ci && npm run build && npm run publish`. Git ignore l'archive. Elle a été construite le 2026-12-27, avant le découpage en bounded contexts : si Google refuse la 1.4.0, corriger depuis le commit de cette archive, pas depuis `main`. Ne pas envoyer celle du 26/10, qui contient les anciennes adresses Discord.

## Ce qui reste à faire, dans l'ordre

1. Johan envoie la 1.4.0 depuis son compte développeur. Dans [`docs/chrome-web-store.md`](docs/chrome-web-store.md), quatre points changent : description, finalité unique, justifications de `identity` et `alarms`, case « Authentication information ». Aucun outil de Claude ne peut agir sur le tableau de bord du Store.
2. Supprimer les deux anciens webhooks Discord, si ce n'est pas déjà fait : plus aucune version publiée ne les utilise.

## MyAnimeList, dans la 1.4.0

Quand le lecteur lit un chapitre, l'extension avance sa liste MyAnimeList, s'il y a connecté son compte dans About. AniList est codé mais éteint : sans identifiant client, il n'est ni affiché ni contacté. Les règles sont dans les specs de `core/reading-lists/use-cases/`.

- **À la publication**, `DISCLOSURE_VERSION` passe à 2 : chaque lecteur est interrogé de nouveau, et le suivi attend sa réponse.
- **MyAnimeList** : l'identifiant client de Johan est dans `reading-lists.ts`.
- **AniList** : accord demandé par mail à contact@anilist.co le 2026-12-25, réponse attendue. Johan a choisi le 2026-12-27 de sortir MyAnimeList seul en attendant. Pour l'allumer : [`docs/chrome-web-store.md`](docs/chrome-web-store.md), partie 6.
- **Vrais services** : la recherche a été comparée le 2026-12-25 à leurs vraies réponses, sur 16 titres connus. 13 sont reconnus sur chacun, aucun de travers. Les homonymes (*Wind Breaker*) sont écartés, et renommer ne suffit pas à les départager. Le 2026-12-25, l'extension construite a aussi été essayée avec le vrai compte MyAnimeList de Johan : connexion, ajout au chapitre 3, passage au 4, pas de recul au 2, déconnexion. Jamais essayées en vrai : la connexion et l'écriture sur AniList.
- **Vérifié le 2026-12-27** : build de production, 1156 tests Jest, 53 scénarios d'interface, 7 parcours de l'extension construite, dont un pour MyAnimeList simulé (connexion, envoi, chapitre plus bas, déconnexion).

## Ce qui est livré sur `main`

- **Méthode.** pstack (portage Claude Code `@jiroamato/pstack` 0.19.0) dans `.claude/`, le code et ses contrôles font autorité, le reste tient dans [`ARCHITECTURE.md`](ExtensionTrackerScan/ARCHITECTURE.md).
- **Architecture.** Core sans framework, découpé en bounded contexts ([carte](ExtensionTrackerScan/context-map.cjs), [vocabulaire](ExtensionTrackerScan/CONTEXT.md)), front Angular en atomic design, UI « Night Reader ».
- **Reconnaissance des pages.** Catalogue + parseur générique fondé sur l'accord entre signaux de page (titre, og, h1, fil d'Ariane, JSON-LD, texte, images).
- **Identité de série.** `SeriesKey`, alias, fusion au chargement, « Renommer » et « Fusionner avec… » dans la bibliothèque.
- **Confirmation des nouvelles séries.** Sur un site non fiable, une nouvelle série attend la confirmation du lecteur. Un site devient fiable après 3 séries ajoutées sans correction ; 2 refus d'affilée l'ignorent.
- **Nouveaux chapitres.** Vérification des favoris (« Follow ») dans le navigateur, sans serveur : flux RSS, page de la série, URL N+1 calibrée. Badge, notifications optionnelles.
- **Couvertures** en miniatures locales, **demande de note** de l'extension, **diagnostics** vers le relais (résumé quotidien, erreurs dédoublonnées), **écran About**.

## Chiffres mesurés

| Mesure | Résultat |
|---|---|
| Parseur, sites déjà vus (`eval:parser`, train) | 294/316 pages faisables exactes, 0 de travers |
| Parseur, sites jamais vus (lot scellé n°3, tour 4) | 59,7 % exactes, environ 20 % des pages reconnues mal titrées |
| Ajouts automatiques de travers avec la confirmation (`eval:trust`, lot n°3) | 0 |
| Nouveaux chapitres (`eval:new-chapters`) | 98,2 % de réponses justes, 0 fausse alerte |
| Identité de série (`eval:identity`) | précision 98,1 %, rappel 48,2 % |

Conclusion de la boucle « viser 100 % » : des règles écrites à la main plafonnent sur des sites inconnus. La précision dans la bibliothèque vient de la confirmation, pas du parseur. Journal : `.scratch/run-100.tsv` (non versionné).

## Ce qu'on attend de Johan

1. **Finir le passage au relais des messages.** Il est en service : l'extension poste à un relais (`ExtensionTrackerScan/relay/`) qui ouvre une issue par message dans un dépôt GitHub privé, où Claude les lit chaque jour. Le jeton GitHub, dans Vercel, est à renouveler avant son expiration. Détails : [`relay/README.md`](ExtensionTrackerScan/relay/README.md).
   1. Fait : la 1.3.0, qui passe par le relais, est publiée.
   2. Supprimer les deux anciens webhooks Discord. Leurs adresses restent lisibles dans l'historique git et dans les versions déjà publiées : seule leur suppression les rend inutilisables.
2. **Politique de confidentialité sur la fiche Chrome Web Store.** Fait avec la 1.3.0 : la fiche déclare l'historique web, l'activité et le contenu des sites. Les textes à coller et les cases à cocher : [`docs/chrome-web-store.md`](docs/chrome-web-store.md).
3. Décisions déjà prises : nom du manifeste inchangé, diagnostics activés par défaut, badge conservé quand les vérifications sont sur Off, IA de Chrome non intégrée.

## Pistes suivantes

- **Nettoyage déterministe des titres** : suffixes de langue (« Solo Leveling DE »), « Online Free », « (MANGA) - RAW », « Next Chap N », « Arc Elbaf | One Piece ». Le tour 5 du parseur (branche locale `hillclimb-round5`, 63cfb73, non poussée) en contient une partie mais a deux régressions en historique : chapitre lu « 2020 » au lieu de 20 depuis l'URL, et numéro pris dans un fragment d'URL (`#/chapter-26`). Juger tout nouveau tour sur un lot scellé neuf.
- **Gemini Nano écarté** : sur 302 cartes à confirmer, trois modèles ouverts de taille comparable abîment plus de titres qu'ils n'en corrigent (au mieux 25 corrigés contre 28 abîmés).
- **Limite connue** : si le parseur prend le chapitre d'une autre série pour une série déjà suivie, la ligne avance quand même (cas vitruyen1 du lot n°2).
- Petits suivis : le filtre par titre ne cherche pas dans les alias ; la tuile d'initiales affiche « L( » pour un titre avec parenthèse.

## Données restées dans l'ancien conteneur

Les lots scellés n°1 et n°2 sont versionnés (`eval/parser/captures/sealed-1.json`, `sealed-2.json`). Le lot n°3 (`/tmp/sealed3/`), les scripts de capture et de jugement (`/tmp/sealed*/tools/`, `/tmp/judge*/`) et la page de test Gemini Nano (`/tmp/chrome-ai/nano-eval.html`) n'existaient que dans le conteneur d'octobre : les considérer comme perdus. De même, les branches locales `hillclimb-round3`, `hillclimb-round5` et `chrome-ai-titles` n'ont pas été poussées.

## Pour reprendre

Depuis `ExtensionTrackerScan/` : `npx jest --maxWorkers=2`, `npm run verify:build`, `npm run verify:ui`, `npm run eval:parser`, `npm run eval:identity`, `npm run eval:new-chapters`, `npm run eval:trust -- <lots scellés>`. La CI lance `verify:architecture`, `verify:code`, `verify:build`, Jest, `verify:evals`, `verify:ui` et `verify:extension` sur chaque pull request et sur `main`, et `verify:mutation` (le domaine) chaque lundi.

Pièges : le logo a une seule source, `src/assets/logo.svg` : après un changement, `npm run icons` refait les PNG et le favicon. La plupart des captures de `verify/baseline/` montrent encore l'ancien logo, sous le seuil de tolérance. dans un conteneur Claude, préfixer `verify:ui` par `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. Le numéro de version figure dans neuf références de `verify/baseline/` : les changer avec le manifeste.
