# Carte des contextes

Source canonique pour : les bounded contexts du core, ce que chacun publie, qui a le droit de s'en servir.
Les couches à l'intérieur d'un contexte : [`architecture.md`](architecture.md).

La carte exécutable est [`context-map.cjs`](../../../context-map.cjs). `npm run verify:architecture` refuse, sur chaque
pull request, tout import qu'elle ne liste pas. Changer une relation, c'est changer ce fichier et ce tableau ensemble.

## Les contextes

| Contexte | La question à laquelle il répond | Type |
|---|---|---|
| `library` | Quelles séries le lecteur suit-il, et où en est-il ? | cœur |
| `page-recognition` | Cette page est-elle un chapitre, de quelle série ? | cœur |
| `new-chapters` | Un chapitre est-il paru depuis la dernière lecture ? | cœur |
| `covers` | Quelle image représente cette série ? | support |
| `reading-lists` | Comment garder AniList et MyAnimeList à jour ? | support |
| `library-upkeep` | Comment supprimer, renommer ou fusionner une série partout à la fois ? | support |
| `consent` | Qu'est-ce que le lecteur a accepté ? | générique |
| `diagnostics` | Que s'est-il mal passé, sans dire qui ? | générique |
| `store-rating` | Est-ce le bon moment pour demander une note ? | générique |

Deux dossiers ne sont pas des contextes :

- `shared-kernel/` : `ScanTitle`, `SeriesKey`, `Chapter`, `siteOf`. Des valeurs immuables qui veulent dire la même chose
  partout. Jamais un agrégat, un repository ou une règle propre à un contexte.
- `platform/` : l'horloge, le minuteur, la transaction, l'adresse du relais. De la technique sans métier.

## Qui utilise qui

La flèche va de celui qui utilise vers celui qui publie. Il n'y a pas de cycle.

```mermaid
flowchart TD
  upkeep[library-upkeep] --> library
  upkeep --> covers
  upkeep --> chapters[new-chapters]
  covers --> library
  chapters --> library
  lists[reading-lists] --> library
  rating[store-rating] --> library
  library --> recognition[page-recognition]
  covers --> recognition
  chapters --> recognition
  recognition --> diagnostics
  diagnostics --> consent
```

`library`, `covers`, `new-chapters` et `reading-lists` lisent aussi `consent`. `library`, `covers` et `new-chapters`
envoient des événements à `diagnostics`.

| Publié par | Quoi | Relation |
|---|---|---|
| `library` | `ScanSnapshot`, lu par `TrackedScansPort` | Langage publié, en lecture seule. L'agrégat `ScanLibrary` et `ScanRepository` restent privés : aucun autre contexte ne peut écrire la bibliothèque |
| `page-recognition` | `Reading`, `PageSignals`, `parsePage`, le lexique | Conformiste : ses clients prennent son vocabulaire tel quel |
| `consent` | la réponse du lecteur | Conformiste |
| `diagnostics` | `TelemetryEvent`, `TelemetryRecorderPort` | Langage publié. Chaque contexte traduit lui-même son fait en événement (`cover-search-event.ts`, `chapter-check-event.ts`) : `diagnostics` ne connaît le modèle de personne |
| Sites, Chrome, AniList, MyAnimeList, relais | leurs réponses | Couche anti-corruption, toujours dans un gateway |

`library-upkeep` est le seul à écrire dans trois contextes. Supprimer une série retire aussi sa couverture et sa veille :
c'est un processus qui les traverse, pas une règle de la bibliothèque. Il est en partenariat avec eux.

## Ajouter du code

1. Trouve la question du tableau à laquelle il répond. Aucune ne convient : c'est peut-être un nouveau contexte,
   ajoute-le ici et dans `context-map.cjs`.
2. Il a besoin d'un autre contexte : lis ce que celui-ci publie. S'il ne publie pas ce qu'il faut, publie une valeur
   en lecture seule, pas l'agrégat.
3. La flèche ferait un cycle : la règle est du mauvais côté, ou c'est un processus à part.

## Limites connues

- Les contextes partagent un processus et un déploiement. Ils s'appellent par des ports, sans événements ni outbox.
- Le front et les points d'entrée peuvent importer n'importe quel contexte : ils les assemblent.
- Les doubles `in-memory/` et les specs échappent à la carte.
