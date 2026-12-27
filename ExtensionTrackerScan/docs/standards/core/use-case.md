# Pattern use-case

Source canonique pour : la structure d'un use-case, ses ports, ses anti-patterns. Les couches :
[`architecture.md`](architecture.md). Les tests : [`testing.md`](testing.md).

## Principes

- **Un use-case est une fonctionnalité métier.** Il est le point d'entrée du modèle du domaine et orchestre
  l'agrégat pour atteindre un but.
- Nom : **verbe + nom**, suffixe `UseCase` : `RecordVisitedPageUseCase`, `RateScanUseCase`.
- Une seule méthode publique : `execute(...)`. Elle est `async` dès qu'un port l'est.
- Les ports arrivent par le constructeur, en `private readonly`. Jamais un gateway, jamais `container.get`.
- **Une écriture est toujours un use-case**, même d'apparence triviale : supprimer un scan, le mettre en
  favori, le noter, proposer un site. C'est le seul endroit où vivent les invariants.
- **Un use-case automatique lit d'abord le consentement au suivi.** Il part d'une page ouverte, d'une alarme ou de
  l'ouverture de l'extension, sans que le lecteur l'ait demandé : la première ligne d'`execute()` lit
  `TrackingConsentRepository` et s'arrête sans `granted`, avant tout autre port. Le garde est dans le use-case, pas
  dans le point d'entrée : aucun nouvel appelant ne peut l'oublier ([`domain-model.md`](domain-model.md), « Le
  consentement au suivi »).
- **Une lecture n'a pas de use-case.** L'appelant lit le port directement (`scanRepository.load()`). Un
  use-case qui ne fait que retourner l'appel d'un port est une méthode passe-plat : supprime-le.
- `execute()` retourne un résultat métier : le `snapshot()` de la bibliothèque après l'écriture, ou un
  résultat du domaine. Jamais un message d'affichage.

## Les ports

- Un port est une interface du dossier `ports/` de son contexte, en termes métier. Suffixe `Port`, ou `Repository` pour la
  persistance d'un agrégat : `ScanRepository`, `CrashReporterPort`, `ClockPort`.
- Ses méthodes sont des verbes du domaine : `reportUnparsedPage(page)`, pas `execute(url, title, error)`.
- **Toutes les interactions avec les ports restent visibles dans `execute()`.** Aucun helper privé n'appelle
  un port.
- **Un chargement, un enregistrement.** Un use-case charge la bibliothèque une fois et l'enregistre une
  fois, même s'il traite cent pages de l'historique.
- **Un use-case d'un autre contexte lit la bibliothèque par `TrackedScansPort`**, jamais par `ScanRepository`, qui sait
  aussi l'écrire ([`context-map.md`](context-map.md)).
- L'heure vient de `ClockPort`. Un use-case n'appelle jamais `new Date()` ni `Date.now()`.

## La transaction

- Un use-case qui enregistre la bibliothèque ou les séries à confirmer le fait dans
  `transactions.perform(...)` (`TransactionPerformerPort`), **chargement compris**. `npm run verify:code` refuse un
  `load` ou un `save` laissé dehors.
- La frontière est écrite dans `execute()`. Pas de proxy ni de décorateur posé au câblage : il la cacherait.
- Dedans, seulement le chargement, l'agrégat et l'enregistrement. Le réseau, l'historique du navigateur et la
  télémétrie restent dehors : ils feraient attendre un clic du lecteur.
- Une transaction n'en ouvre pas une autre : la seconde attendrait la première sans fin.
- **Elle isole, elle n'annule pas.** `chrome.storage` n'a pas de retour en arrière : si le deuxième enregistrement
  échoue, le premier reste.

```ts
// ✅ ports visibles, un chargement, un enregistrement, l'agrégat décide
export class ImportReadingHistoryUseCase {
  constructor(
    private readonly browserHistory: BrowserHistoryPort,
    private readonly scanRepository: ScanRepository,
    private readonly pageTitleParser: PageTitleParser,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(): Promise<ScanSnapshot[]> {
    const visitedPages = await this.browserHistory.findVisitsNotYetImported();
    const readings = this.pageTitleParser.parseReadings(visitedPages);
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      library.recordReadings(readings);
      await this.scanRepository.save(library);
      return library.snapshot();
    });
  }
}
```

## Anti-patterns

- **Logique dans un point d'entrée.** `background.ts` qui boucle sur l'historique et fusionne les scans. Le
  point d'entrée appelle `execute()`, c'est tout.
- **Getter d'inspection.** `if (existingScan.whenWasItRead > newScan.whenWasItRead) return` dans le
  use-case. La règle « une lecture plus ancienne ne remplace pas la plus récente » appartient à
  `ScanLibrary.recordReading()`.
- **Mutation d'un objet reçu.** `newScan.title = newScan.title.replace(...)` modifie l'argument de
  l'appelant. Le domaine construit un `ScanTitle` normalisé.
- **Nettoyage d'entrée dans le use-case.** Message sans titre, `page.title` absent dans l'historique : la
  frontière les écarte. `execute()` reçoit des entrées propres.
- **Anti-corruption dans le use-case.** Relire une date `Date.toString()` stockée par l'ancienne version
  est le travail du gateway, qui retourne une bibliothèque propre.
- **Préoccupation d'affichage.** `execute()` ne retourne ni texte d'interface ni booléen « afficher le
  message ». La page décide de l'affichage.
- **Paramètre booléen qui change le comportement.** Deux comportements font deux méthodes, ou deux
  use-cases.
- **Erreur avalée.** `console.log(error); return []` dans le domaine. Une page non analysée est un résultat
  du domaine (`ParsedPage` de type `unparsed`), que le use-case transmet au `CrashReporterPort`.
