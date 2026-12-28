# Le vocabulaire

Un concept, un nom : le code reprend ces termes mot pour mot, en anglais. Un terme nouveau s'ajoute ici d'abord.
ESLint lit la colonne « À éviter » et refuse ses noms composés (`scansList`) ; les mots simples (`score`) restent à
l'œil.

Dans l'interface, le produit s'appelle « Scan Tracker ». Le `name` du manifeste reste celui de la fiche du Store.

## Les contextes

| Contexte | La question à laquelle il répond |
|---|---|
| `library` | Quelles séries le lecteur suit-il, et où en est-il ? |
| `page-recognition` | Cette page est-elle un chapitre, de quelle série ? |
| `new-chapters` | Un chapitre est-il paru depuis la dernière lecture ? |
| `covers` | Quelle image représente cette série ? |
| `reading-lists` | Comment garder AniList et MyAnimeList à jour ? |
| `library-upkeep` | Comment supprimer, renommer ou fusionner une série partout à la fois ? |
| `consent` | Qu'est-ce que le lecteur a accepté ? |
| `diagnostics` | Que s'est-il mal passé, sans dire qui ? |
| `store-rating` | Est-ce le bon moment pour demander une note ? |

## Les termes

| Terme | Sens | À éviter |
|---|---|---|
| `Scan` | Une série (manga, manhwa, webtoon) que le lecteur suit | `webtoon`, `story`, `manga` dans un nom de type |
| `ScanLibrary` | Tous les scans suivis par le lecteur | `scansList`, `scanList`, `scansTab` |
| `ScanTitle` | Le titre d'un scan, normalisé | `titleWebpage` pour ce sens |
| `SeriesKey` | La forme normalisée d'un `ScanTitle` qui reconnaît la même série sous un titre un peu différent | `normalizedTitle`, `slug`, `fuzzyTitle` |
| `aliases` | Les autres titres sous lesquels un scan a été lu, gardés après un renommage ou une fusion pour reconnaître ses lectures | `otherTitles`, `formerTitles`, `synonyms` |
| `MergedScans` | Les deux scans d'une fusion tels qu'avant elle, avec leur couverture et leur veille, gardés le temps de l'annulation | `mergeBackup`, `undoData` |
| `SeriesMatch` | Le verdict de deux `SeriesKey` : `same`, `different` ou `ambiguous` | `similarity`, `score` |
| `Chapter` | Le numéro du dernier chapitre lu, un nombre | un `chapter` en `string` |
| `Reading` | La lecture d'un chapitre d'un scan à une date | `newScan`, `scanVisited` |
| `readAt` | La date de la dernière lecture | `whenWasItRead`, `wasRead`, `dateReading` |
| `ReadingOrigin` | L'appareil d'une lecture : `this-device` (ce navigateur), `other-device` (une visite que Chrome a synchronisée depuis un autre appareil, le téléphone le plus souvent) ou `unknown`. L'interface dit « Read on another device », jamais « phone » : Chrome ne dit pas quel appareil | `device`, `isMobile`, `source` pour ce sens (`source` est la provenance d'une `PendingSeries`) |
| `PhoneHandoff` | Ce qu'il faut pour reprendre une série sur le téléphone : son titre, le chapitre à lire et son adresse. L'interface dit « Continue on phone » | `share`, `qrData` |
| `Favorite` | Un scan que le lecteur suit : seuls les favoris sont vérifiés pour de nouveaux chapitres. L'interface dit « Follow » (bouton cloche, « Following only », tri « Following ») ; le code et le stockage gardent `Favorite`. L'étoile est réservée à la note. | `fav`, `isFavorited` |
| `Rating` | La note de 1 à 10 donnée par le lecteur | `rate`, `score` |
| `RemovedScan` | Un scan supprimé, avec sa couverture et sa veille, gardé le temps de l'annulation | `deletedItem`, `trash`, `backup` |
| `VisitedPage` | Le titre et l'URL d'une page vue dans le navigateur | `message`, `page` sans type |
| `pageTitle` | Le contenu de `<title>` d'une page visitée | `titleWebpage`, `titleWepPage` |
| `PageSignals` | Une `VisitedPage` et ce que le content script lit en plus sur la page : `og:title`, `h1`, titres de section (`h1` à `h3`), début du texte visible, fil d'Ariane, JSON-LD, option sélectionnée, images et liens, nombre de grandes images et de longs paragraphes. `isEmbedded` dit qu'elle est affichée dans une autre page, sans avoir été ouverte ; `isIncognito`, qu'elle l'est en navigation privée | `pageData`, `metadata`, `message` |
| `WebsitePattern` | Le format de titre d'un site, qui permet d'en extraire scan et chapitre | `parser`, `websiteJson` |
| `SupportedWebsite` | Un site présent dans le catalogue | `availableWebsites` en copie |
| `VerifiedWebsite` | Un site dont `npm run eval:parser` lit exactement une vraie page de chapitre capturée, ou un site vivant du catalogue | `supportedWebsites` pour ce sens |
| `UnsupportedWebsite` | Un site absent du catalogue, analysé par des indices génériques | `unknownSite`, `genericSite` |
| `UnrecognizedSite` | Un site dont une page ouverte ressemble à un chapitre que l'extension n'a pas su lire, et l'adresse de la dernière de ces pages. Il reste sur l'appareil tant que le lecteur ne l'envoie pas. L'interface dit « Sites Scan Tracker couldn't read » | `unreadableSite`, `missedSite`, `failedSite` |
| `UnrecognizedSites` | Les `UnrecognizedSite` à proposer au lecteur, et le nom de ceux auxquels il a déjà répondu, en l'envoyant ou en l'écartant (`answeredHosts`) | `siteInbox`, `sitesToReport` |
| `ReadingTrust` | Le verdict sur une lecture reconnue : `trusted` (elle entre dans la bibliothèque), `needs-confirmation` (elle attend le lecteur) ou `ignored` (son site est ignoré) | `confidence`, `score` |
| `PendingSeries` | Une nouvelle série reconnue sur un site dont la reconnaissance n'est pas fiable, en attente de la confirmation du lecteur. L'interface dit « new series to confirm » | `suggestion`, `candidate`, `draft` |
| `SeriesSuggestions` | Toutes les `PendingSeries` et la `HostTrust` de chaque site | `inbox`, `queue` |
| `HostTrust` | Ce que les choix du lecteur ont appris d'un site sur ses nouvelles séries : confirmées sans correction, refusées, titres refusés | `siteScore`, `reputation` |
| `ChapterMention` | Le numéro de chapitre qu'un texte de la page annonce, avec le texte qui l'entoure | `marker`, `match` |
| `WebsiteProposal` | Un site que le lecteur demande d'ajouter, par l'adresse d'une de ses pages de chapitre. L'interface dit « Request a site » | `notification` pour ce sens |
| `seriesUrl` | L'adresse de la page d'une série, qui liste ses chapitres | `seriesLink`, `mangaUrl` |
| `Cover` | L'état connu de la couverture d'une série : `found` ou `missing` | `image`, `poster`, `thumbnail` pour ce sens |
| `Thumbnail` | La vignette WebP d'une couverture, en data URL, stockée par l'extension | `coverUrl`, `imageData` |
| `CoverCandidate` | Une image d'une page qui pourrait être la couverture, avec le `Referer` à envoyer | `imageCandidate`, `pic` |
| `CoverSearch` | La recherche de la couverture d'une série, étape par étape | `coverFinder`, `coverLookup` |
| `ChapterWatch` | L'état connu de la veille des chapitres d'un favori : `up-to-date`, `new`, `unsupported` ou `failing` | `subscription`, `tracker`, `notification` pour ce sens |
| `ChapterCheck` | Une vérification des chapitres parus d'un favori, étape par étape | `poll`, `scrape`, `crawl` |
| `SiteChecks` | Les vérifications des favoris d'un même site, l'une après l'autre. Elles s'arrêtent dès que le site refuse de répondre | `siteQueue`, `hostLane` |
| `NewChapter` | Un chapitre paru après le dernier lu, sur le même site | `update`, `release` |
| `HostProfile` | Ce que l'extension a appris d'un site pour vérifier ses chapitres, et sa pause en cours | `siteConfig`, `hostInfo` |
| `ReportSettings` | Le choix du lecteur d'envoyer ou non au développeur les pages qu'un site supporté n'a pas permis de lire et les diagnostics (`sendsParseReports`, oui par défaut ; l'interface dit « Send diagnostics to the developer », jamais « anonymous » : un signalement porte l'adresse d'une page) | `consent`, `privacy` pour ce sens |
| `TrackingConsent` | L'accord du lecteur pour que l'extension lise ses pages et son historique, contacte les sites et envoie les diagnostics : `not-asked`, `granted` ou `declined`. L'interface dit « tracking » (« Agree and start tracking », « Tracking is off », « Stop tracking ») | `permission` (celle de Chrome), `privacySettings`, `optIn` |
| `ConsentAnswer` | Une réponse du lecteur à l'écran de consentement : son choix, la version du texte lu et la date | `consentRecord` |
| `DISCLOSURE_VERSION` | La version du texte de l'écran de consentement (la « disclosure ») | `consentVersion`, `termsVersion` |
| `TelemetryEvent` | Un fait observé par l'extension (erreur, vérification, couverture...), compté pour les diagnostics | `metric`, `log`, `analytics` |
| `TelemetryLog` | Les décomptes de l'installation, jour par jour, et l'état de leurs envois | `stats`, `metrics` |
| `DailyDigest` | Le résumé d'un jour de décomptes, envoyé une fois au développeur | `report` seul, `summary` |
| `WatchSettings` | La fréquence de vérification choisie par le lecteur (`CheckFrequency` : un `CheckInterval` ou `off`) | `preferences`, `options` |
| `ReadingList` | Une liste de mangas en ligne que le lecteur tient et que l'extension fait avancer : `anilist` ou `myanimelist`. `READING_LISTS` en donne le nom affiché et l'identifiant client public | `tracker`, `provider`, `listService` |
| `ListAccount` | Le compte d'une `ReadingList` que le lecteur a connecté : `connected` (sa `ListSession` et `syncsSince`) ou `interrupted` (`session-expired`, `cancelled` ou `failed` : la session a pris fin, le lecteur a annulé la connexion, ou elle a échoué) | `user`, `profile`, `credentials` |
| `ListSession` | Les jetons d'un compte connecté, leur date d'obtention et leur expiration. `ListGrant` est ce qu'une `ReadingList` accorde, avant d'être daté | `auth`, `token` pour ce sens |
| `syncsSince` | La date à partir de laquelle les lectures partent vers la liste : celle de la première connexion, ou `WHOLE_LIBRARY` quand le lecteur a envoyé toute sa bibliothèque | `since`, `startDate` |
| `SeriesLink` | Ce que l'extension sait d'une série sur une `ReadingList` : `linked` (`mediaId` et `settledChapter`) ou `not-found` (la date de l'essai). L'interface dit « not found » | `mapping`, `binding` |
| `settledChapter` | Le dernier chapitre lu qui n'a plus rien à envoyer, parce qu'il est parti ou parce que la liste était déjà plus avancée | `lastSynced`, `sentChapter` |
| `ListSeries` | Une série telle qu'une `ReadingList` la connaît : `mediaId`, nombre total de chapitres s'il est connu, et la `ListEntry` du lecteur (progression et statut). `SeriesCandidate` y ajoute ses titres et dit si c'est un roman : un résultat de recherche | `media`, `manga` dans un nom de type |
| `ListAnswer` | La réponse d'une `ReadingList` : `answered`, `session-expired`, `unavailable` ou `rejected` | `response`, `result` |
| `RatePrompt` | La demande faite au lecteur de noter l'extension sur le Chrome Web Store, et où il en est : `never-shown`, `snoozed`, `rated` ou `declined` | `review`, `feedback`, `nag` |
| `firstUsedAt` | La date du premier usage de l'extension : son installation, ou la première ouverture de la popup d'un lecteur installé avant | `installDate`, `installedAt` |
| `timesOpened` | Le nombre d'ouvertures de la bibliothèque par le lecteur, l'ouverture en cours comprise | `openCount`, `visits`, `sessions` |
| `Transaction` | Le chargement puis l'enregistrement de ce que la popup et le service worker écrivent tous les deux (bibliothèque, séries à confirmer, couvertures, veille, demande de note), sans autre écriture au milieu, qu'elle vienne de la popup ou du service worker (`TransactionPerformerPort`) | `queue`, `mutex`, `lock` hors du gateway |
| `TrackedScans` | La bibliothèque vue par un autre contexte : on la lit, on ne l'écrit pas (`TrackedScansPort`) | `readonlyLibrary`, `libraryView` |
