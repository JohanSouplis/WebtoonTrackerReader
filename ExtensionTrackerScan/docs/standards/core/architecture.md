# Architecture du core

Source canonique pour : les couches du core, la règle de dépendance, les points d'entrée, les gateways, la
racine de composition. Le pattern use-case : [`use-case.md`](use-case.md). Le modèle : [`domain-model.md`](domain-model.md).

## Contexte

Le core (`src/app/core/`) est le métier de l'extension, en TypeScript sans framework, en architecture
hexagonale. Quatre points d'entrée le consomment : `background.ts`, `content-script.ts`, `offscreen.ts` et
l'application Angular. Dans cette extension, `background.ts` joue le rôle du back : il écrit la bibliothèque de scans à
chaque page lue et à chaque import de l'historique.

## Les contextes

Le core est découpé en bounded contexts : `library`, `page-recognition`, `new-chapters`, `covers`, `reading-lists`,
`library-upkeep`, `consent`, `diagnostics`, `store-rating`. Chacun a ses propres couches. Ce qu'ils publient et qui
peut s'en servir : [`context-map.md`](context-map.md).

## Les couches

| Couche | Contenu | Interdits |
|---|---|---|
| `<contexte>/domain/` | Agrégat, Value Objects, services du domaine, catalogue des sites | tout import hors d'un `domain/` ou du `shared-kernel/` |
| `<contexte>/use-cases/` | Un use-case par fonctionnalité métier | `chrome.*`, `fetch`, `console`, tout gateway |
| `<contexte>/ports/` | Interfaces en termes métier | type de transport (`Response`, `chrome.history.HistoryItem`) |
| `<contexte>/gateways/` | Implémentations des ports : Chrome, Discord, in-memory | toute décision métier |
| `core/container.ts` | Racine de composition du service worker | logique |

Ces dépendances, et celles des couches Angular, sont vérifiées par `npm run verify:architecture`
(`.dependency-cruiser.cjs`), que la CI lance sur chaque pull request. Changer une règle ici, c'est changer aussi le
contrôle. Les appels à `chrome.*`, `fetch` et `console`, qui ne sont pas des imports, sont refusés par `npm run verify:code`.

**Règle de dépendance** : `use-cases → domain` et `use-cases → ports`. `gateways → ports` et
`gateways → domain`. Le domaine ne dépend de rien. Un use-case ne connaît jamais un gateway.

Le core n'importe ni `@angular/*`, ni `rxjs`, ni `inversify`, ni `axios`, ni `cheerio`. Seuls
les `gateways/` et `core/container.ts` font exception, chacun pour sa technologie. Un port qui renvoie de
l'asynchrone renvoie une `Promise`, jamais un `Observable`.

```ts
// ❌ le domaine importe un framework
import { inject } from 'inversify';
export class RetrieveTitleAndChapter {
  constructor(@inject('CrashReport') private crashReport: CrashReport) {}
}

// ✅ classe nue, le container la construit
export class RecordVisitedPageUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly crashReporter: CrashReporterPort,
    private readonly clock: ClockPort,
  ) {}
}
```

## Arborescence

```
src/
  background.ts            point d'entrée : écoute les événements Chrome, appelle les use-cases
  content-script.ts        point d'entrée : une fois le suivi accepté, envoie les PageSignals de la page au service worker
  offscreen.ts             point d'entrée : récupère une page et rend ses PageSignals au service worker
  page-signals-reader.ts   lit les PageSignals d'un Document, pour le content script et le document offscreen
  page-signals-message.ts  frontière : réduit le message du content script en PageSignals
  cover-backfill-message.ts frontière : la demande de la popup « cherche les couvertures de ces scans »
  reading-history-import.ts l'import de l'historique : au réveil, toutes les heures et à chaque réponse au consentement
  new-chapters-alarm.ts    l'alarme de la veille des chapitres, et l'ouverture d'une notification cliquée
  reading-list-sync.ts     les passes vers AniList et MyAnimeList, et les demandes d'About (connecter, déconnecter, tout envoyer)
  reading-list-message.ts  frontière : réduit une demande d'About, et n'accepte que celles des pages de l'extension
  telemetry-alarm.ts       l'alarme du résumé du jour, et les erreurs non rattrapées du service worker
  telemetry-message.ts     frontière : réduit le message d'erreur de la popup, de l'offscreen ou du content script
  thrown-error.ts          frontière : réduit une erreur levée (`unknown`) en nom, message et pile
  app/core/
    container.ts           racine de composition du service worker (seul import d'inversify)
    shared-kernel/         scan-title.ts · series-key.ts · chapter.ts · site.ts
    platform/              l'horloge, le minuteur, la transaction, l'adresse du relais
    <contexte>/            un dossier par contexte de context-map.md
      domain/              le modèle
      use-cases/           un fichier par fonctionnalité, son .spec.ts à côté
      ports/               les interfaces dont ses use-cases ont besoin
      gateways/            leurs implémentations : Chrome, relais, AniList, MyAnimeList
        in-memory/         les doubles des tests, et les données de `ng serve` (dev-*.ts)
```

Un dossier n'existe que s'il a du contenu.

## Points d'entrée

Un point d'entrée est un adapter primaire, l'équivalent d'un controller. Il fait trois choses et rien
d'autre :

1. Il reçoit l'événement du navigateur (`chrome.runtime.onMessage`, le minuteur d'import, un clic).
2. Il valide la forme du message reçu : c'est une frontière, le message est `unknown`.
3. Il appelle le `execute()` d'un use-case.

```ts
// ❌ background.ts lit le stockage et applique la règle lui-même
chrome.storage.local.get({ scans: [] }, function (result) {
  var scansList: Scan[] = updateScansWithNewVisitedScan(result['scans'], { ... } as Scan);
  chrome.storage.local.set({ scans: scansList }, function () {});
});

// ✅ background.ts parse la frontière et délègue
chrome.runtime.onMessage.addListener((message: unknown) => {
  const visitedPage = parseVisitedPage(message);
  if (visitedPage) {
    void recordVisitedPage.execute(visitedPage);
  }
});
```

`content-script.ts` ne lit rien de la page avant l'accord du lecteur. Il charge le consentement par son gateway, sans
passer par `container.ts`, puis suit ses changements (`chrome.storage.onChanged`) : un accord donné dans un autre
onglet démarre la lecture sans recharger la page, un retrait l'arrête. Un `load()` qui rejette ne démarre rien.
Après une mise à jour de l'extension, l'ancien script reste dans les pages ouvertes avec un contexte invalidé
(`chrome.runtime.id` absent) : il se tait, sans lever d'erreur.

`content-script.ts` ne contient aucune règle. Il lit la page telle quelle (`document.title`, `location.href`,
`og:title`, `og:site_name`, `canonical`, le premier `h1`, le fil d'Ariane, les nœuds JSON-LD, les options
sélectionnées) et l'envoie. Il renvoie la page quand son titre change, car certains sites ne posent le titre du
chapitre qu'après le chargement. Enregistrer deux fois la même lecture ne change rien : le renvoi est sans risque.
`background.ts` réduit le message (`unknown`) en `PageSignals` dans `page-signals-message.ts`, y compris le
décodage des entités HTML que certains sites laissent dans leur JSON-LD (`I&#8217;ll`).

Le content script et `offscreen.ts` lisent une page par la même fonction, `readPageSignals(document, url)` de
`page-signals-reader.ts` : la page lue en direct et la page récupérée par le service worker donnent les mêmes
signaux. Le service worker n'a pas de DOM. Pour lire une page qu'il récupère (la page d'une série), il passe par
le document offscreen (`chrome.offscreen`, raison `DOM_PARSER`), via le gateway
`chrome-offscreen-page-reader.gateway.ts`.

Le message ne porte que les images et les liens que les règles de couverture peuvent retenir
(`withCoverCandidatesOnly`) : une page de webtoons.com liste plus de mille épisodes, et le message est renvoyé à
chaque changement de titre. Une image reste si son texte alternatif ne nomme aucun numéro, page ou chapitre absent
des titres de la page (`mayNameTheSeries`), un lien s'il reste sur le site et porte un texte (`isInsideSite`).
Les doublons partent, puis 10 images et 50 liens au plus restent, ceux du fil d'Ariane d'abord. Le corpus de
couvertures passe par la même réduction.

La popup et le service worker écrivent la même bibliothèque, chacun dans son processus. Un use-case la charge puis
l'enregistre entière : deux écritures en même temps partiraient du même état, et la dernière effacerait l'autre (un
chapitre lu pendant un clic sur « Follow »). Tout use-case qui enregistre la bibliothèque ou les séries à confirmer
ouvre donc une transaction ([`use-case.md`](use-case.md), « La transaction »). Son gateway,
`web-lock-transaction-performer.gateway.ts`, prend un verrou `navigator.locks`, partagé par toutes les pages de
l'extension et rendu par Chrome si la popup se ferme. La recherche de couverture, lente et sans écriture de la
bibliothèque, reste dehors.

`reading-history-import.ts` enchaîne ses imports : l'accord du lecteur réveille parfois le service worker, qui
lance déjà un import. Deux imports en parallèle liraient le même registre et livreraient deux fois les mêmes visites.
Chaque réponse au consentement lance un import, et le use-case décide seul s'il peut lire.

Tous les écouteurs Chrome se posent au premier niveau de `background.ts`, de façon synchrone : Chrome ne rejoue
l'événement qui a réveillé le service worker qu'à un écouteur déjà posé. Aucun n'attend le consentement, ce sont les
use-cases qui le lisent.

Une alarme (`chrome.alarms`, toutes les 30 minutes) lance la passe de la veille des chapitres
(`CheckNewChaptersUseCase`). `new-chapters-alarm.ts` crée l'alarme si elle n'existe pas : la recréer à chaque
réveil du service worker la repousserait sans fin. Une passe en cours n'en lance pas une seconde. Chaque
changement de la clé `scans` (une lecture, un favori, une suppression) recompte la pastille
(`ShowNewChapterCountUseCase`).

`reading-list-sync.ts` lance une passe vers AniList et MyAnimeList (`SyncReadingListsUseCase`) à chaque changement de la
clé `scans`, après une connexion ou « Send my whole library », et toutes les 10 minutes. L'alarme n'existe que si un
compte est connecté : elle ne réveille jamais le service worker d'un lecteur qui n'a pas de compte. Une seule passe
tourne à la fois, et un changement pendant une passe en relance une après elle. Le service worker est le seul à écrire
les comptes et les liens : About lui envoie ses demandes (`reading-list-message.ts`) et suit le résultat par
`chrome.storage.onChanged`. La fenêtre de connexion (`chrome.identity.launchWebAuthFlow`) ferme la popup en s'ouvrant :
ouverte depuis la popup, la connexion n'aboutirait jamais. Un message n'est accepté que d'une page de l'extension
(`sender.id` et `sender.url`), jamais d'un content script.

La popup ne télécharge aucune image. Elle demande au service worker de chercher les couvertures des lignes
affichées sans couverture (`cover-backfill-message.ts`), et relit leurs couvertures à chaque couverture
enregistrée (`chrome.storage.onChanged` sur les clés `cover:`, le temps de la recherche) : elles apparaissent une à
une. Le service worker est le seul à chercher et enregistrer une couverture. La popup ne fait que supprimer celle du
scan qu'elle supprime.

## Gateways

- Un gateway implémente un port et ne connaît que deux mondes : la technologie et le domaine.
- **L'anti-corruption est dans le gateway.** Le gateway Chrome relit le format déjà stocké chez les
  utilisateurs : clé `scans`, dates au format `Date.toString()`, `rating` et `aliases` absents. Il le traduit en objets
  du domaine. Le domaine ne se défend jamais contre une donnée sale.
- **Les couvertures vivent sous une clé par série**, `cover:<SeriesKey du titre affiché>`, hors de la clé `scans` : un
  enregistrement de la bibliothèque reste petit, et la popup ne lit que les couvertures des lignes affichées.
  La veille des chapitres suit la même règle : `watch:<SeriesKey>` pour un `ChapterWatch`, `host:<site>` pour un
  `HostProfile`, `watch-settings` pour la fréquence, `report-settings` pour le choix des rapports,
  `telemetry` pour le `TelemetryLog`, `series-suggestions` pour les `SeriesSuggestions`, `history-import` pour le registre de
  l'import de l'historique, `tracking-consent` pour la réponse au consentement (`choice`, `disclosureVersion`,
  `answeredAt` en ISO). Une réponse absente ou mal formée se lit `not-asked`, jamais `granted`. La demande de note vit sous `rate-prompt`, et le fait « le lecteur a
  ouvert un nouveau chapitre signalé » sous `new-chapter-opened`, écrit sans rien relire.
- **Un compte vit sous `list-account:<liste>`** (jetons, dates en ISO, `syncsSince`), **un lien sous
  `list-link:<liste>:<SeriesKey du titre affiché>`.** Un compte mal formé se lit comme absent. Une modification de compte
  relit la valeur stockée, et elles se suivent dans une file : renouveler une session et demander toute la bibliothèque
  en même temps ne se perdent pas. Les jetons ne sortent de l'appareil que vers le service qui les a donnés.
- Une réponse d'AniList ou de MyAnimeList se lit en `unknown`. Une série dont la progression est illisible est écartée :
  la prendre pour 0 ferait reculer la liste du lecteur.
- **Le format stocké dans `chrome.storage.local` est un contrat public.** Les utilisateurs de la version
  publiée doivent relire leurs données après une mise à jour. Un changement de format ajoute la lecture de
  l'ancien format dans le gateway, il ne casse jamais les données existantes.
- Un gateway ne prend aucune décision métier : pas de `if` métier, pas de règle.
- **L'import de l'historique reçoit chaque visite une fois** (`BrowserHistoryPort.findVisitsNotYetImported`), y
  compris une visite que Chrome synchronise depuis un autre appareil après l'import suivant. Une visite est une page
  à sa date de dernière visite (`url|lastVisitTime`) : une page relue est une nouvelle visite. Le gateway Chrome
  tient le registre `history-import` : `coveredUntil`, le début du dernier import, pris avant la recherche, et
  `delivered`, les visites déjà livrées des 3 derniers jours (`SYNC_GRACE`). Il cherche depuis
  `coveredUntil - SYNC_GRACE` et saute les visites déjà livrées. Sans registre, il reprend l'ancienne clé
  `dateLastSearch` : les visites antérieures comptent comme livrées, et la clé part après l'écriture du registre.
  Rejouer une fenêtre par le domaine ne convient pas : la lecture ressusciterait un scan supprimé, la page illisible
  repartirait au développeur et une série écartée par les plafonds reviendrait.
- Une erreur de transport (`chrome.runtime.lastError`, `!response.ok`) se traduit dans le gateway. Elle sort
  en rejet de la `Promise` ou en résultat du domaine, jamais en `Response` ou en objet Chrome.
- Chaque port a une variante in-memory dans `gateways/in-memory/`. Elle sert au mode développement
  (`ng serve`) et de double dans les specs : une seule implémentation, fidèle au contrat.

## Racine de composition

- `core/container.ts` construit les use-cases du service worker. C'est le seul fichier qui importe
  `inversify`, et seul `background.ts` l'importe.
- Les use-cases n'ont aucun décorateur. Le container les construit avec `toDynamicValue`.
- Côté Angular, le câblage passe par les fichiers providers : [`../front/state.md`](../front/state.md).

## Où placer une règle

> **Si l'import de l'historique produisait la même donnée qu'une page visitée, la règle devrait-elle encore
> s'appliquer ?**
> - **Oui** : c'est une règle métier, elle va dans le core (agrégat, Value Object ou use-case).
> - **Non, elle n'existe qu'à cause du transport** (forme du message, format stocké, payload Discord) : elle va
>   dans le point d'entrée ou le gateway.
> - **Non, elle n'existe qu'à cause d'un écran** (filtre, troncature, tri par défaut) : elle va dans
>   Angular, cf. [`../front/architecture.md`](../front/architecture.md).
