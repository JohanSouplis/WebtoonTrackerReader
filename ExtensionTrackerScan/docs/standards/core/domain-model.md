# Modèle du domaine

Source canonique pour : l'agrégat, les Value Objects, la séparation commande/requête, le catalogue des sites.
Le vocabulaire : [`../naming.md`](../naming.md).

## Les briques

Le domaine se modélise avec des briques DDD nommées. Le type fourre-tout (`Scan` avec ses champs `string`
modifiés de partout) est banni du code neuf : chaque objet est soit l'agrégat, soit un Value Object, soit
une projection de lecture.

| Brique | Objet | Contenu |
|---|---|---|
| Agrégat | `ScanLibrary` | Tous les scans suivis par le lecteur. Tient les invariants de la bibliothèque. |
| Value Object | `ScanTitle`, `SeriesKey`, `Chapter`, `Rating`, `Reading` | Immuable, égalité par valeur, valide dès la construction |
| Projection de lecture | `ScanSnapshot` | Donnée en lecture seule, sans identité ni mutateur. Lue par Angular et par le gateway. |
| Service du domaine | `PageTitleParser` | Transforme une page visitée en `ParsedPage`, à l'aide du catalogue |
| Service du domaine | `parseUnsupportedWebsitePage` | Reconnaît une lecture sur un site hors catalogue quand les signaux de la page s'accordent |
| Catalogue | `WEBSITE_PATTERNS` | Les sites supportés et le format de titre de chacun |
| Liste générée | `VERIFIED_WEBSITES` | Les sites vérifiés sur une vraie page de chapitre, avec la date de vérification |
| Agrégat | `SeriesSuggestions` | Les nouvelles séries en attente de confirmation et ce que chaque site a appris (`HostTrust`) |
| Service du domaine | `readingTrustOf` | Dit si une lecture entre dans la bibliothèque, attend le lecteur ou est ignorée (`ReadingTrust`) |

Préfère un Value Object à un champ primitif. Une notion qui porte une règle (normalisation, intervalle,
comparaison) est un Value Object.

## L'agrégat `ScanLibrary`

`ScanLibrary` est l'agrégat de la bibliothèque. Ses invariants :

- une lecture enrichit le scan de la même série, reconnue par la `SeriesKey` de son titre affiché ou d'un de ses
  alias (voir plus bas) ; le scan garde son titre affiché, la lecture ne le renomme pas ;
- supprimer, noter ou mettre en favori vise le titre affiché, comparé par `ScanTitle.equals()` (casse
  ignorée) ;
- une lecture plus ancienne que la lecture enregistrée ne remplace pas celle-ci ;
- une note est un entier de 1 à 10, que le lecteur peut effacer (`clearRating`, `ClearRatingUseCase`) ;
- un scan garde l'adresse de la page de sa série (`seriesUrl`) que la lecture la plus récente a lue ; une
  lecture sans cette adresse (l'import de l'historique) garde l'adresse connue si elle vient du même site,
  l'oublie sinon ;
- noter, mettre en favori ou supprimer un scan absent échoue par une erreur du domaine ;
- une lecture porte son origine (`ReadingOrigin`) ; le scan garde l'origine de la lecture qu'il retient, la plus
  récente, au chargement comme à une fusion ;
- un scan supprimé peut revenir (`reinstate`) : il reprend sa lecture, son favori et sa note, et se fusionne
  comme au chargement si la même série a été relue entre-temps.

`DeleteScanUseCase` rend la bibliothèque et le scan retiré (`RemovedScan` : le scan, sa couverture et son
`ChapterWatch` s'ils existent). `RestoreScanUseCase` le remet en place, couverture et veille comprises : c'est
l'annulation d'une suppression. La couverture remise ne remplace pas une couverture trouvée entre-temps
(`settleCover`).

Le gateway reconstruit l'agrégat par `ScanLibrary.restore(snapshots)` et l'enregistre par `snapshot()`.

`restore()` fusionne les scans dont un titre (affiché ou alias) a une `SeriesKey` égale à un titre de l'autre
(`SeriesKey.equals()`, jamais `match()`) : une bibliothèque enregistrée avant la règle d'identité peut contenir
deux lignes pour une série. Le scan fusionné garde la place du premier, la lecture la plus récente (titre
compris), tous les autres titres des deux scans en alias, le favori si l'un l'était, et la note de la lecture la
plus récente, sinon celle de l'autre. Fusionner une bibliothèque déjà fusionnée ne change rien.

## L'origine d'une lecture

Le lecteur lit sur son ordinateur, avec l'extension, et sur son téléphone, avec Chrome sans extension. Chrome
synchronise l'historique du téléphone : l'import de l'historique en reçoit les visites, parfois des heures après la
lecture. La ligne du scan dit alors que le dernier chapitre a été lu sur un autre appareil.

- Une page lue par le content script est `this-device`. Une visite de l'historique prend l'origine que Chrome lui
  donne (`BrowserHistoryPort.originOf`), demandée seulement pour une visite qui donne une lecture.
- `unknown` : une lecture stockée avant cette règle, une visite de plus de 3 jours au moment de l'import (Chrome
  n'est pas interrogé : le premier import reste rapide), une visite que Chrome ne qualifie pas.
- L'origine suit la lecture : le scan prend celle de la lecture qu'il retient, et une `PendingSeries` la garde
  jusqu'à son ajout.

## Corriger la bibliothèque

La reconnaissance d'un site hors catalogue se trompe parfois sur le titre (`Classmate - Capítulo`,
`Lookism ( Makine)`, `Punch` pour `One Punch-Man`). Le lecteur corrige sa bibliothèque lui-même, et ses lectures
suivantes doivent retomber sur la ligne corrigée.

- Un scan porte, en plus de son titre affiché, ses **alias** (`aliases`) : les autres titres sous lesquels la série
  a été lue. Une lecture se reconnaît par la `SeriesKey` du titre affiché ou d'un alias, d'abord à l'égalité, puis
  par `SeriesKey.match()`. Un alias n'a jamais la `SeriesKey` du titre affiché ni d'un autre alias du scan.
- **Renommer** (`rename`, `RenameScanUseCase`) : le titre choisi devient le titre affiché, l'ancien titre
  affiché devient un alias. Le favori, la note et la lecture ne changent pas. Si une lecture du titre choisi
  irait sur un autre scan, le renommage échoue par `SeriesAlreadyTracked`, qui nomme ce scan : la page propose
  alors de fusionner.
- **Fusionner** (`merge`, `MergeScansUseCase`) une source dans une cible : la cible garde son titre affiché et
  prend la lecture la plus récente des deux (chapitre, adresse, date, page de la série), le favori si l'un l'était,
  sa note, sinon celle de la source. Le titre et les alias de la source deviennent des alias de la cible, et la
  source disparaît. Fusionner un scan avec lui-même échoue par `MergeIntoItself`.
- La couverture fusionnée est celle de la lecture la plus récente, sauf si seule l'autre a une image ; la veille
  est celle de la lecture la plus récente, sinon l'autre (`mergedCoverAndWatchOf`).
- Une fusion s'annule comme une suppression : `MergeScansUseCase` rend les deux scans tels qu'avant
  (`MergedScans` : chaque scan, sa couverture et sa veille), et `UnmergeScansUseCase` remet la cible à sa place
  dans cet état, ramène la source, et rend à chacune sa couverture et sa veille.
- Supprimer un scan supprime ses alias avec lui : une lecture sous un ancien alias crée un nouveau scan.

## L'identité d'une série

Un lecteur change de site, et un site change de domaine : la même série revient sous un titre un peu différent.
`SeriesKey` est la forme normalisée d'un `ScanTitle` qui reconnaît la même série. Une fausse fusion écrase le
chapitre d'une autre série, une fusion manquée laisse seulement un doublon : **dans le doute, ce sont deux
séries.**

- `SeriesKey.of()` retire la casse, les accents (Unicode NFKD), les apostrophes et la ponctuation, les articles
  `the`, `a`, `an`. `×` devient `x`, `&` devient `and`, les chiffres romains `II` à `IX` deviennent des chiffres.
- `SeriesKey.equals()` compare ces mots, dans l'ordre.
- `SeriesKey.match()` rend `same`, `different` ou `ambiguous`. `same` : clés égales, ou égales sans espaces
  (`Nano Machine`, `Nanomachine`), ou mêmes mots dans un autre ordre, sans `of` ni `s` final
  (`Return of the Mount Hua Sect`, `Mount Hua Sect's Return`). `ambiguous` : tous les mots de l'un figurent dans
  l'autre (`Solo Leveling`, `Solo Leveling: Ragnarok`). Le domaine traite `ambiguous` comme `different`.
- Un nombre n'est jamais ignoré : `The Breaker 2` et `The Breaker 3` restent deux séries. Un mot ajouté non plus :
  `(Remake)`, `(Novel)`, `0`, un sous-titre font une autre série.
- Pas de similarité approximative (distance d'édition) : elle confond des séries proches sans preuve qu'elle
  n'écrase rien. Un alias d'une autre langue (`Jeonjijeok Dokja Sijeom`) ou une reformulation
  (`Return of the Blossoming Blade`) demande une source d'alias, pas une règle sur le titre.
- Toute modification de cette règle se mesure avec `npm run eval:identity` ([`testing.md`](testing.md)).

## La page d'une série

`seriesPageUrlOf(page, title)` (`series-page.ts`) trouve sur une page de chapitre le lien vers la page de sa série,
dans l'ordre : un élément du fil d'Ariane JSON-LD (`ListItem`), un lien du fil d'Ariane, un lien de la page. Le
texte du lien doit désigner la même série (`SeriesKey.match()` rend `same`), et le lien reste sur le même site,
sans être la page elle-même ni l'accueil. Sinon la page n'a pas de lien de série : on ne devine jamais
l'adresse depuis le chemin de l'URL.

## La couverture d'une série

Une couverture remplace le monogramme à gauche du titre. Une image fausse (une page du chapitre, un logo, une
bannière) coûte plus cher que pas d'image : **dans le doute, le monogramme reste.**

- `Cover` (`cover.ts`) est l'état connu de la couverture d'une série : `found` (une `Thumbnail` WebP en data URL,
  sa source `page` ou `series-page`, sa date) ou `missing` (la date de l'essai). Une série sans état n'a jamais
  été cherchée.
- Une série se cherche si elle n'a pas d'état, ou si son dernier essai manqué date de 7 jours ou plus
  (`isCoverDue`). Une couverture trouvée ne se cherche plus.
- Une couverture trouvée reste. Deux recherches de la même série peuvent tourner ensemble (la page lue et la
  popup) : celle qui se termine sans image ne remplace pas la couverture que l'autre a trouvée (`settleCover`).
  `CoverRepository.update()` applique ce choix à l'état enregistré, et le gateway Chrome passe les mises à jour une
  à une, pour qu'aucune ne parte d'un état déjà dépassé.
- `CoverSearch` (`cover-search.ts`) est la machine à états d'une recherche. Elle dit l'étape suivante
  (télécharger une image, lire une page, terminé) et le use-case exécute l'étape par un port. Les règles
  vivent dans la machine, les ports restent visibles dans `execute()`.
- **Les candidates d'une page**, dans l'ordre : `og:image`, `twitter:image`, `link[rel=image_src]`, l'image
  JSON-LD d'un nœud `ComicSeries`, `ComicStory` ou `Book`, puis une `<img>` dont le texte alternatif désigne la
  série. Sur une page de chapitre, ce texte est exactement le titre (`SeriesKey.equals()`) : les pages du
  chapitre ont un texte comme `Titre Chapter 248 Page 1`. Sur la page de la série, le texte peut contenir le
  titre, sans numéro ni mot de page ou de chapitre autour.
- **Une image est acceptée** si elle est en portrait (largeur sur hauteur entre 0,5 et 0,9) et large d'au moins
  100 px. La première acceptée gagne.
- Si aucune candidate de la page lue n'est acceptée, la recherche lit une fois la page de la série et applique
  les mêmes règles. Une image déjà essayée ne se télécharge pas deux fois.
- L'image se télécharge avec la page où elle a été trouvée en `Referer`, sauf vers un hôte qui sert un leurre à
  un `Referer` étranger (`uploads.mangadex.org` hors de `mangadex.org`) : aucun `Referer` alors.
- `BackfillCoversUseCase` cherche au plus 10 séries par ouverture de la popup, parmi les lignes affichées sans
  couverture, une requête à la fois par site. Il part de la page de la série si le scan la connaît, sinon de la
  dernière page lue.
- Supprimer un scan supprime la couverture de sa série (`DeleteScanUseCase`). Aucun autre scan ne la partage : la
  bibliothèque ne garde qu'un scan par `SeriesKey`, `restore()` et `recordReading()` fusionnent les autres.
- La couverture et la veille vivent sous le titre affiché. Renommer les déplace sous le nouveau titre
  (`CoverRepository.move`, `ChapterWatchRepository.move`) après l'enregistrement de la bibliothèque ; fusionner
  écrit celles retenues sous la cible et supprime celles de la source. Un déplacement interrompu laisse la ligne
  sans état connu : la recherche de couverture et la veille la traitent alors comme jamais cherchée, et la
  rattrapent d'elles-mêmes.

## Les nouveaux chapitres d'un favori

L'extension vérifie, dans le navigateur du lecteur et sans serveur, si un chapitre plus récent que le dernier lu
est paru pour chaque favori. Une fausse alerte coûte plus cher qu'une alerte manquée : **un chapitre n'est
« nouveau » que si la page lue montre un numéro strictement supérieur au dernier chapitre lu, sur le même site.**
Les numéros ne se comparent qu'entre pages d'un même site : un autre site numérote autrement.

- `ChapterWatch` (`chapter-watch.ts`) est l'état connu de la veille d'un favori, sur le site de sa dernière
  lecture : `up-to-date` (le plus haut chapitre vu, la date), `new` (le chapitre, son adresse, la date de
  la découverte), `unsupported` (la raison, la date) ou `failing` (depuis quand, le nombre d'essais, le prochain
  essai, le dernier état connu). Une série sans état n'a jamais été vérifiée. Un état d'un autre site que la
  dernière lecture ne compte pas. Toute stratégie qui trouve un chapitre trouve aussi son adresse : la ligne et
  la notification ouvrent ce chapitre, jamais le chapitre déjà lu. Un état `new` stocké sans adresse est oublié, et
  la série est vérifiée à nouveau.
- Le statut affiché (`watchStatusOf`) vaut `new` si le scan est un favori et si le chapitre trouvé dépasse le
  chapitre lu. Lire ce chapitre efface donc l'alerte sans rien écrire. Un scan qui n'est plus favori n'est plus
  vérifié ni signalé.
- `ChapterCheck` (`chapter-check.ts`) est la machine à états d'une vérification. Elle dit l'adresse à lire, le
  use-case la lit par un port, jusqu'à une issue : `answered` (le plus haut chapitre et la stratégie), `unsupported`,
  `blocked` ou `unreachable`. Les pages se lisent par expressions régulières : le service worker n'a pas de DOM.
- **Les stratégies**, dans l'ordre du registre `STRATEGIES` ; la première qui répond gagne :
  1. `feed` : le flux RSS de la série. WEBTOON publie `/rss?title_no=<n>`, WordPress (Themesia, MangaReader)
     `/category/<slug de la page de la série>/feed/`. Un élément ne compte que si son lien désigne la série
     (`title_no`, slug). Le flux d'une série Madara (`/manga/<slug>/feed/`) ne liste aucun chapitre.
  2. `series-page` : la page de la série (`seriesUrl`). Ses liens de chapitre de la même série, sous l'adresse de
     la page ou portant son slug, donnent le plus haut chapitre. La liste compte si elle a au moins 3 chapitres et
     atteint le chapitre lu ; sinon la dernière page d'une liste paginée se lit une fois. Une liste qui donne le
     même numéro à deux adresses (une nouvelle numérotation par volume) ne compte pas.
  3. `next-chapter-url` : l'adresse du chapitre lu, avec le numéro suivant. Un site qui affiche n'importe quel
     numéro (`mangakatana`, `demonicscans`...) mentirait : avant de croire une réponse positive, l'extension lit une
     fois le chapitre lu plus 4000 (`far-chapter`). Avant de croire une réponse négative, elle vérifie une fois que
     la page du chapitre lu affiche son numéro (`current-chapter`) : un site qui remplit ses pages en JavaScript ne
     l'affiche pas.
  Le lien « suivant » d'une page de chapitre ne sert pas : rempli en JavaScript ou périmé, il se trompe.
- **Ce qu'on apprend d'un site** (`HostProfile`, une entrée par site) : les leçons des stratégies (`feed`
  présent ou absent, liste de chapitres présente ou non, numéro lointain refusé ou renvoyé, chapitre lu affiché ou
  non), chacune avec sa date, valables 7 jours. Une leçon « ça marche » encore valable ne cède pas à un échec
  isolé. Le site garde aussi sa pause en cours.
- Une décimale compte (`16.2` puis `17`). Le numéro est celui que la page affiche, jamais un index d'URL
  (`episode_no` de WEBTOON).
- Hors périmètre : les sites qui ne s'affichent qu'en JavaScript (MangaDex, Weeb Central, Kakao...), les défis
  JavaScript de Cloudflare, les API tierces. L'API de MangaDex demande de passer par un proxy aux applications qui
  l'appellent depuis un navigateur : sans serveur, l'extension ne l'appelle pas. MangaUpdates et Comick suivent
  d'autres numérotations que le site du lecteur.

**La cadence** (`planChapterChecks`) :

- Une alarme réveille le service worker toutes les 30 minutes. Un favori est dû quand sa dernière vérification
  date de l'intervalle choisi (`1h`, `6h` par défaut, `24h`, dans `WatchSettings`) ; un favori `unsupported` se
  revérifie après 7 jours ; un favori `failing` réessaie après 15 minutes, puis le double, jusqu'à l'intervalle.
- Le lecteur peut arrêter la veille (`off`) : aucun favori n'est alors vérifié, et la pastille garde les
  chapitres déjà trouvés.
- Une passe vérifie 50 favoris au plus, les plus en retard d'abord. Les sites se vérifient en parallèle, mais
  une seule requête à la fois par site, à 3 secondes d'écart au moins, plus 0 à 2 secondes au hasard.
- Un site qui répond 403, 429, 503 ou une page de vérification anti-robot arrête sa file et se met en pause une
  heure, puis le double à chaque refus, jusqu'à 24 heures.
- Chaque vérification enregistre son état dès sa fin : une passe interrompue (le service worker s'arrête)
  reprend à la passe suivante, sans refaire les favoris déjà vérifiés. Relancer une passe ne refait rien qui ne
  soit dû.

**Les alertes** :

- La pastille de l'icône compte les favoris au statut `new`, avec ou sans notifications.
- Une notification n'annonce qu'un chapitre découvert par cette passe, jamais un chapitre déjà annoncé. Une
  passe qui trouve plusieurs chapitres les groupe dans une seule notification. Un clic ouvre le chapitre s'il est
  seul, sinon la bibliothèque.
- Les notifications sont une permission optionnelle, demandée quand le lecteur les active. Sans elle, la ligne
  du scan et la pastille montrent toujours les nouveaux chapitres.
- Supprimer un scan supprime son `ChapterWatch` (`DeleteScanUseCase`).
- Toute modification d'une stratégie se mesure avec `npm run eval:new-chapters` ([`testing.md`](testing.md)).

## La demande de note

La popup propose au lecteur de noter l'extension sur le Chrome Web Store, une fois qu'elle lui a servi. Une demande
trop tôt ou trop souvent coûte plus cher qu'une note manquée : **dans le doute, on ne demande pas.**

- `RatePrompt` (`rate-prompt.ts`) est l'état de la demande : la date du premier usage (`firstUsedAt`), le nombre
  d'ouvertures de la bibliothèque (`timesOpened`), si le lecteur a déjà ouvert un nouveau chapitre signalé, et où en
  est la demande (`RatePromptState`) : `never-shown`, `snoozed` (jusqu'à quand, combien de fois elle a été montrée),
  `rated` ou `declined`. `rated` et `declined` sont définitifs.
- Chaque ouverture de la bibliothèque compte (`askForRating`), que la demande soit montrée ou non, et l'ouverture en
  cours compte : la 5e peut demander. Une demande stockée avant ce décompte repart de 0 ouverture.
- Le premier usage est la date d'installation (`chrome.runtime.onInstalled`, raison `install`). Un lecteur installé
  avant cette règle n'en a pas : sa première ouverture de la popup le fixe, et il attend comme un nouveau lecteur.
  Un premier usage déjà connu ne change jamais.
- **La demande est due** (`shouldAskForRating`) si l'extension a servi, soit un nouveau chapitre signalé ouvert, soit
  assez d'ouvertures, assez de scans et assez de jours d'usage, les trois ensemble, et si la demande n'est ni
  définitive, ni en attente, ni épuisée.
- Montrer la demande compte une fois et la met en attente : une demande ignorée ne revient pas à la prochaine
  ouverture. « Not now » la remet en attente à partir du clic. « Rate it » ouvre les avis du Chrome Web Store et
  ne redemande plus, comme l'entrée permanente « Rate the extension ». « Don't ask again » ne redemande plus.
- Pas de tri des avis (« vous aimez ? oui : le store, non : un formulaire »), pas de contrepartie : le
  texte rappelle que l'extension est gratuite, il ne promet rien et ne pose aucune condition. Le
  Chrome Web Store interdit les notes récompensées.

| Seuil | Valeur | Pourquoi |
|---|---|---|
| Ouvertures de la bibliothèque | 5 | Le lecteur revient de lui-même : l'extension fait partie de ses habitudes |
| Scans suivis | 3 | Le suivi a reconnu plusieurs séries, sans écarter un lecteur régulier qui en suit peu |
| Jours depuis le premier usage | 7 | Un cycle de parution hebdomadaire : le lecteur est revenu au moins une fois à un nouveau chapitre |
| Attente après une demande | 30 jours | Une demande par mois au plus, loin de la précédente |
| Demandes au total | 3 | La limite qu'Apple impose aux demandes de note d'une app (3 par an) : au-delà, c'est du harcèlement |

Les valeurs vivent dans une seule table du code, `RATE_PROMPT_RULES`.

## Le consentement au suivi

L'extension ne lit, ne récupère et n'envoie rien d'elle-même avant l'accord du lecteur sur un écran de l'extension.
Le Chrome Web Store demande que ce texte soit dans le produit et que l'accord soit un geste précis, avant la première
collecte.

- `TrackingConsent` (`tracking-consent.ts`) vaut `not-asked`, `granted` ou `declined`. Une `ConsentAnswer` garde le
  choix, la date et la version du texte auquel le lecteur a répondu.
- **Une réponse ne vaut que pour le texte lu.** `consentOf` rend `not-asked` sans réponse, ou pour une réponse à une
  autre version que `DISCLOSURE_VERSION`. Changer ce que l'extension lit, contacte ou envoie augmente
  `DISCLOSURE_VERSION` : chaque lecteur est de nouveau interrogé. Corriger une faute ne l'augmente pas.
- **Sans `granted`, rien ne se passe** dans les use-cases automatiques : `RecordVisitedPageUseCase`,
  `ImportReadingHistoryUseCase`, `RecordCoverUseCase`, `BackfillCoversUseCase`, `CheckNewChaptersUseCase`,
  `RecordTelemetryUseCase`, `SendDailyDigestUseCase` et `SyncReadingListsUseCase`. L'import s'arrête avant de chercher
  les visites : son registre n'avance pas, et l'historique antérieur à l'accord s'importe à l'accord. Le résumé du jour
  oublie ses décomptes, comme quand les diagnostics sont coupés. La veille relit le consentement avant chaque favori :
  une passe dure plusieurs minutes, et le lecteur peut arrêter le suivi pendant ce temps.
- `ProposeWebsiteUseCase` n'est pas concerné : le lecteur envoie lui-même l'adresse.
- `GrantTrackingConsentUseCase` enregistre le choix des diagnostics **avant** l'accord : aucun diagnostic ne part avec
  un réglage que le lecteur n'a pas encore donné. Un arrêt entre les deux laisse `not-asked`.
- « Not now » et « Stop tracking » enregistrent `declined` (`DeclineTrackingConsentUseCase`). La bibliothèque reste
  entière et utilisable.
- À l'installation et à chaque mise à jour, `AskForTrackingConsentUseCase` ouvre l'écran dans un onglet si le
  consentement est `not-asked`. Un lecteur déjà installé n'a pas de réponse stockée : il est interrogé comme les autres,
  sans rien perdre.

## Les listes AniList et MyAnimeList

Quand le lecteur lit un chapitre, l'extension met à jour sa liste AniList ou MyAnimeList, s'il y a connecté son compte
lui-même, dans About. L'échange va dans un seul sens, de l'extension vers la liste. Une fausse mise à jour abîme une
liste tenue depuis des années : **dans le doute, rien ne part, et une progression ne recule jamais.**

- `READING_LISTS` (`reading-lists.ts`) est la seule liste des services, avec leur identifiant client. Il est public par
  nature, et le dépôt l'est aussi : aucun secret n'y entre. Un service sans identifiant client n'est ni proposé ni
  contacté ; si aucun n'en a, la section d'About disparaît. Le mode développement les propose tous.
- **Ce qui part** : le titre affiché de la série, pour la chercher, puis son `mediaId`, le chapitre et le statut. Rien
  d'autre.
- **Seulement ce qui est lu après la connexion** (`syncsSince`). La bibliothèque se remplit toute seule depuis
  l'historique : l'envoyer entière sans le demander surprendrait. « Send my whole library » lève cette limite. Une
  reconnexion après une session expirée garde `syncsSince` : les chapitres lus entre-temps partent aussi.
- **Reconnaître la série** (`candidateFor`). Le titre affiché est cherché sur la liste. Un roman est écarté, comme une
  série dont le total connu est inférieur au chapitre lu. Reste une série dont un titre (principal, anglais, d'origine,
  synonyme) donne `same` avec la `SeriesKey` affichée. Une seule : elle est liée. Plusieurs : seulement si une seule a
  une clé égale. Sinon la série est `not-found`, et se recherche après 30 jours.
- Le lien vit sous la `SeriesKey` du titre affiché. Renommer une série change sa clé et relance donc une recherche :
  c'est ainsi que le lecteur corrige un titre que la liste ne connaît pas, et About le dit.
- **La progression** est la partie entière du chapitre, et rien ne part sous 1. L'entrée de la liste se lit toujours
  d'abord. Rien ne part si elle est au même chapitre ou plus loin, si elle est terminée ou en relecture, ou si le
  chapitre dépasse le total connu, car les numérotations diffèrent alors. Sinon le statut devient « terminé » au
  dernier chapitre connu, « en cours » avant.
- Un chapitre qui n'a rien à envoyer est réglé quand même (`settledChapter`) : la série n'est plus demandée avant que
  le lecteur avance.
- **Une passe** (`SyncReadingListsUseCase`) avance les listes en parallèle, une requête à la fois par liste, à 2,2
  secondes d'écart au moins (AniList accepte 30 requêtes par minute). Elle traite 40 séries au plus par liste, les
  dernières lues d'abord. Chaque lien s'enregistre dès qu'il est réglé : une passe interrompue reprend à la suivante.
- Avant chaque requête, et avant d'enregistrer un lien, la passe relit le consentement et le compte : un arrêt du suivi,
  une déconnexion ou un autre compte l'arrête sur-le-champ.
- **Un échec se range en trois cas.** `session-expired` : le compte devient `interrupted`, la liste s'arrête et About
  propose « Reconnect ». `unavailable` (réseau, 403, 429, 5xx, réponse illisible) : la liste s'arrête et la passe suivante
  réessaie. `rejected` (tout autre refus) : la série devient `not-found` et la passe continue, pour qu'une série ne
  bloque jamais les autres. L'échec d'une liste n'arrête pas l'autre.
- Une session qui se renouvelle (MyAnimeList) se renouvelle à la moitié de sa durée, avant la première requête d'une
  passe. Attendre l'expiration demanderait une reconnexion à un lecteur qui n'ouvre pas son navigateur ce jour-là : le
  jeton de renouvellement expire en même temps.
- **Connecter** (`ConnectReadingListUseCase`) oublie les liens de cette liste, car le compte a pu changer.
  **Déconnecter** (`DisconnectReadingListUseCase`) supprime le compte puis ses liens, sans rien effacer de la liste en
  ligne. Se connecter est un geste du lecteur : seul l'envoi automatique attend le consentement au suivi.

## Les diagnostics

Le développeur apprend comment l'extension se comporte chez ses lecteurs. Les décomptes et les erreurs décrits ici ne
portent ni historique de lecture, ni titre de série, ni adresse de page, ni identifiant d'installation. Ils ne
portent que des sites (le nom d'hôte, jamais le chemin), des compteurs, des natures d'erreur, la version de
l'extension et la version majeure du navigateur. Ils partent seulement si le suivi est accepté et si le lecteur garde
les rapports (`ReportSettings`). Le même interrupteur garde le signalement d'une page illisible, qui porte, lui,
l'adresse et le titre de la page (« Le catalogue des sites ») : l'interface ne dit donc jamais « anonymous ».

- `TelemetryEvent` (`telemetry.ts`) est un fait observé, en union discriminée : `unhandled-error` (le contexte
  `service-worker`, `popup`, `content-script` ou `offscreen`, le nom de l'erreur, l'empreinte de son message,
  le fichier et la ligne du haut de la pile s'ils sont dans un fichier de l'extension), `storage-error` (le
  contexte et la panne : `quota`, `io` ou `corruption`), `parse-miss` (le site d'une page du catalogue
  illisible), `chapter-check` (le site, l'état de la veille après la vérification, la stratégie qui a répondu, le
  statut HTTP d'une vérification en échec), `cover-search` (`found-page`, `found-series-page` ou `missing`) et
  `proposal-send-failed`, `pending-series` (le site d'une nouvelle série à confirmer et son issue : `added`,
  `added-edited`, `merged` ou `dismissed`, jamais son titre).
- L'empreinte d'un message remplace d'abord ses adresses, ses textes entre guillemets et ses nombres, puis le
  hache (FNV-1a, 8 caractères hexadécimaux) : deux erreurs qui ne diffèrent que par une adresse ou un titre ont
  la même empreinte, et le texte de l'erreur ne part jamais.
- `TelemetryLog` est l'état d'une installation : le décompte du jour (`DayTally`, en UTC), le décompte de la
  veille en attente de son résumé, le dernier jour résumé et la pause imposée par GitHub. Un événement
  s'ajoute au décompte du jour ; le premier événement ou le premier réveil d'un nouveau jour ferme le décompte de
  la veille. Un décompte fermé remplace le précédent : un résumé qui n'est pas parti avant la fin du jour
  suivant est perdu, sans nouvel essai.
- **Le résumé du jour** (`DailyDigest`) : les compteurs par nature d'événement, les issues et stratégies des
  vérifications, les statuts HTTP, les 10 sites les plus vérifiés, les 10 sites aux pages les plus souvent
  illisibles, les couvertures, les issues des nouvelles séries à confirmer et les 10 sites qui en ont le plus, et les
  10 erreurs les plus fréquentes. Un jour sans événement n'a pas de résumé.
  Une alarme horaire l'envoie (`SendDailyDigestUseCase`).
- **Un résumé part au plus une fois.** Le use-case marque le décompte « en cours d'envoi » avant d'envoyer, puis
  l'oublie après la réponse. S'il trouve un décompte encore « en cours d'envoi » (le service worker s'est arrêté
  pendant l'envoi), il le tient pour envoyé : un résumé perdu vaut mieux qu'un résumé en double. Une réponse 429
  ou un navigateur hors ligne prouvent que rien n'est parti : le décompte redevient en attente.
- **Une erreur part aussi tout de suite** (`RecordTelemetryUseCase`), une fois par jour et par empreinte
  (contexte, nom, empreinte du message), 5 au plus par jour. L'empreinte est retenue avant l'envoi : une
  erreur ne part jamais deux fois le même jour, même si l'envoi échoue.
- **GitHub limite la création d'issues.** Le relais répond alors 429, ce qui suspend tout envoi jusqu'à la
  fin du délai qu'il donne (`Retry-After`) ; rien ne se renvoie en boucle. Une erreur pendant la pause est
  comptée dans le résumé, pas envoyée.
- Lecteur qui coupe les rapports : plus rien n'est compté ni envoyé, et le décompte en cours s'efface au
  réveil horaire suivant.
- Seul le service worker écrit le `TelemetryLog`. La popup, le document offscreen et le content script lui
  envoient leurs erreurs par message ; il ne retient de ces messages que les erreurs et l'échec d'une demande
  d'ajout, après en avoir revalidé chaque champ.
- La destination est un seul port, `TelemetryPort`, qui envoie un rapport et rend son issue (`sent`,
  `rate-limited`, `offline`, `failed`). Le gateway Discord poste au relais (`relay/`), sur le canal des signalements.
  Le relais ouvre une issue par message dans un dépôt GitHub privé. Seul le relais connaît le jeton de ce dépôt :
  l'extension et son dépôt sont publics et ne le contiennent pas.

## Les nouvelles séries à confirmer

Sur trois jeux scellés de sites jamais vus, l'analyse générique lit 60 à 75 % des chapitres exactement, et 15 à 20 %
des pages qu'elle reconnaît sous un titre faux (`Solo Leveling DE`, `Doberman Online Free`, `X (MANGA) - RAW`). Le
catalogue et les sites vérifiés sont presque parfaits. Une ligne fausse dans la bibliothèque coûte plus cher qu'un
clic : **une nouvelle série d'un site dont la reconnaissance n'est pas fiable attend la confirmation du lecteur.**

- `readingTrustOf(reading, library, suggestions)` (`reading-trust.ts`) rend la `ReadingTrust` d'une lecture, dans
  l'ordre : `trusted` si la lecture est celle d'un scan suivi (titre affiché ou alias, comme `recordReading`), si son
  site est au catalogue, s'il est vérifié (`isVerifiedWebsite`) ou si le lecteur lui fait confiance (`HostTrust`) ;
  `ignored` si le lecteur a fait ignorer le site ; sinon `needs-confirmation`. Une lecture d'un scan suivi avance
  toujours sa ligne, sans confirmation.
- Une lecture `needs-confirmation` devient une `PendingSeries` de `SeriesSuggestions` (`series-suggestions.ts`) :
  la lecture (titre reconnu, chapitre, adresse, date, page de la série, origine), son site et sa source (`page` ou
  `history`). Une `PendingSeries` se reconnaît par son site et la `SeriesKey` de son titre (`match()` rend `same`) :
  une lecture suivante de la même série sur le même site la met à jour (chapitre, adresse, date, titre gardé) au lieu
  d'en créer une seconde. Une lecture plus ancienne ne change rien.
- **Pas d'inondation** : l'import de l'historique d'un gros lecteur ne noie pas l'écran. Au-delà des plafonds, les
  plus anciennes partent ; une lecture suivante les ramène.
- **Ajouter** (`ConfirmPendingSeriesUseCase`) : la série entre dans la bibliothèque sous le titre reconnu
  (`as-detected`), sous un titre corrigé (`renamed`, le titre reconnu devient un alias) ou dans un scan suivi
  (`merged`, le titre reconnu devient un alias de la cible). C'est `ScanLibrary.recordReadingAs()` : un titre corrigé
  qui désigne un scan suivi le rejoint. Les `PendingSeries` de la même série sur d'autres sites, et toute
  `PendingSeries` que la bibliothèque reconnaît désormais, entrent avec elle.
- **Refuser** (`DismissPendingSeriesUseCase`, « Not a series ») : la `PendingSeries` part et son titre ne sera plus
  proposé pour ce site.
- **Tout ajouter** (`ConfirmSiteSeriesUseCase`) : chaque `PendingSeries` du site est ajoutée sous son titre reconnu,
  la plus ancienne d'abord.
- **Ce qu'un site apprend** (`HostTrust`) : trois séries confirmées à la suite sans correction, et le site devient
  fiable : ses nouvelles séries entrent seules. Une correction, une fusion ou un refus remet ce compte à zéro.
  Deux refus à la suite, et le site est ignoré : ses nouvelles séries ne sont plus proposées, sans bruit. Un ajout
  remet ce compte à zéro. `StopIgnoringSiteUseCase` rend la parole au site (l'écran About liste les sites ignorés).
- La pastille ne compte que les nouveaux chapitres : une `PendingSeries` n'est pas un scan.
- Toute modification d'une règle de confiance se mesure avec `npm run eval:trust` ([`testing.md`](testing.md)).

| Seuil | Valeur | Pourquoi |
|---|---|---|
| Confirmations sans correction pour faire confiance à un site | 3 | `eval:trust`, un lecteur qui répond à chaque question. Sur le jeu 3, jamais réglé, 1 fait entrer seules 4 lectures fausses, 2 en fait entrer 1 (`Monster IT` sur infinitymanga, après deux pages françaises exactes, par le content script comme par l'historique), 3 aucune. Sur le jeu 2, 1, 2 et 3 font entrer la même lecture fausse (vitruyen1), sur le jeu 1 aucune. 3 coûte 1 à 3 questions de plus par jeu |
| Refus pour ignorer un site | 2 | Un refus isolé est une page d'un autre genre ; deux à la suite, un site sans séries |
| `PendingSeries` par site | 10 | Une page de la liste, pour un site |
| `PendingSeries` au total | 30 | Trois sites pleins : au-delà, le lecteur ne lit plus les cartes |
| Titres refusés retenus par site | 20 | Assez pour ne pas reproposer les pages d'un site, sans grossir le stockage |

Les valeurs vivent dans une seule table du code, `SUGGESTION_LIMITS`.

## Tell-Don't-Ask

Un use-case dit à l'agrégat quoi faire. Il ne lit pas son état pour décider à sa place.

```ts
// ❌ le code appelant inspecte, décide et mute
let existingScan = scansList.find((scan) => scan['title'].toLowerCase() === newScan.title.toLowerCase());
if (new Date(existingScan.whenWasItRead) > new Date(newScan.whenWasItRead)) {
  return scansList;
}
existingScan['chapter'] = newScan.chapter;

// ✅ l'agrégat tient la règle
library.recordReading(reading);
```

## Séparation commande et requête

Chaque méthode du domaine est soit une commande, soit une requête, jamais les deux.

- **Commande** : change l'état, retourne `void`. `recordReading`, `remove`, `toggleFavorite`, `rate`,
  `clearRating`, `rename`, `merge`, `unmerge`, `recordReadingAs`, `suggest`, `confirm`, `dismiss`.
- **Requête** : retourne une donnée, ne mute rien. `snapshot`, `equals`.

`updateScansWithNewVisitedScan` mute la liste reçue et la retourne : c'est les deux à la fois. Le code neuf ne
reproduit pas cette forme.

## Value Objects

- Un Value Object est une classe aux champs `readonly`, construite par une fabrique qui valide :
  `Rating.of(7)`, `Chapter.parse("12,5")`.
- Une valeur invalide ne construit pas d'objet. La fabrique `parse` lit un texte venu de l'extérieur et
  retourne `undefined` s'il est invalide. La fabrique `of` reçoit une valeur déjà typée et lève une erreur du
  domaine (`InvalidRating`) si elle est invalide.
- `Chapter` porte un nombre, pas une `string`. La normalisation de `"12,5"`, `"12-5"` et `"12_5"` vit
  dans `Chapter.parse()`, une seule fois.
- `Reading` porte une `Date`, jamais une date en texte. ❌ `whenWasItRead: string`.

## Résultats du domaine en union discriminée

Un résultat à plusieurs issues est une union discriminée, pas un tableau vide ni une exception avalée.

```ts
// ❌ tableau positionnel, issue « inconnue » confondue avec « pas un scan »
execute(titleWebpage: string, url: string): string[]

// ✅ chaque issue est nommée
type ParsedPage =
  | { kind: "reading"; reading: Reading }
  | { kind: "not-a-scan" }
  | { kind: "unparsed"; page: VisitedPage };
```

Un `switch` du use-case sur `ParsedPage.kind` est de l'orchestration, pas une inspection : le domaine a
déjà décidé.

## Le catalogue des sites

- `WEBSITE_PATTERNS` est la seule liste des sites supportés. Un domaine mort y reste tant que l'analyse
  générique ne lit pas ses pages : l'import de l'historique en rencontre encore.
- L'écran « Request a site » affiche `VERIFIED_WEBSITES`, généré par `npm run sites:verified` dans
  `verified-websites.json`. Un site y figure si le content script lit exactement une de ses pages de chapitre
  capturées (`eval/parser/captures/*.json`) sans en lire aucune de travers, ou si c'est un site du catalogue
  dont aucune capture ne le dit mort ou redirigé. Chaque site porte la date de sa capture. La liste ne
  s'écrit pas à la main : après de nouvelles captures, relance le script et commite le fichier.
  `npm run eval:parser` signale un fichier en retard.
- Une demande d'ajout (`ProposeWebsiteUseCase`) porte l'adresse d'une page de chapitre. Si son site est déjà
  vérifié (`isVerifiedWebsite`), rien n'est envoyé et le use-case rend `already-supported` ; sinon il attend
  l'envoi et rend `sent`. Un envoi qui échoue rejette : le lecteur doit pouvoir réessayer.
- Le catalogue est typé (`readonly WebsitePattern[]`), sans `any`. Les formats d'un site forment un tableau,
  pas un objet indexé par `'1'`, `'2'`, `'3'`.
- Un format est un texte à marqueurs (`pageTitle`, `url`) ou, quand le mot devant le numéro change d'une série à
  l'autre, une expression régulière (`chapterThenTitle`) : son premier groupe est le chapitre, le second le titre.
  Weeb Central écrit `Punch 175 | One-Punch Man | Weeb Central` et `# 327 | Vagabond | Weeb Central` : le chapitre est
  le nombre qui termine le libellé, quel que soit son mot.
- `chapterPath` est le chemin sous lequel un site range ses chapitres (`/chapters/`). Ses autres pages (accueil, série,
  recherche) sont ignorées, sans signalement ni `parse-miss`. Une page sous ce chemin dont le titre ne suit aucun
  format reste signalée.
- Une page de chapitre dont le libellé n'a aucun numéro (`Oneshot`) ou un numéro à part de ceux des chapitres
  (`Prologue 16` de Berserk, qui en est au `Chapter 386`) est ignorée sans signalement (`excludedTitlePart`).
- Le catalogue garde la priorité. Une page d'un site supporté qui ne suit aucun format est signalée, jamais
  confiée à l'analyse générique. Le signalement envoie l'adresse et le titre de la page au développeur : il
  n'a lieu que si le suivi est accepté et si le lecteur garde les rapports (`ReportSettings`, activés par défaut,
  à choisir sur l'écran de consentement ou dans l'écran About). Le même choix garde les diagnostics (voir « Les diagnostics »).
- Ajouter un site, c'est ajouter une entrée au catalogue et une ligne au tableau de cas de la spec
  ([`testing.md`](testing.md)).
- Un site n'entre ou ne reste au catalogue que si ses formats battent l'analyse générique sur
  `npm run eval:parser` (section « catalog against the generic parser »). Un site que l'analyse générique lit
  aussi bien quitte le catalogue : il ne reçoit plus de format à maintenir quand il change de titre ou de
  domaine. Un domaine mort ou repris par un autre site quitte le catalogue dès que l'analyse générique couvre
  ses pages.

```ts
// ❌ copie à la main, qui a déjà divergé : battwo.com et harimanga.me sont analysés mais absents de la page
availableWebsites: string[] = ['toonily.com', 'asuracomic.net', ...];

// ❌ le catalogue entier : il affiche des domaines morts et tait les sites lus par l'analyse générique
export const SUPPORTED_WEBSITES = WEBSITE_PATTERNS.map((pattern) => pattern.host);

// ✅ la liste que l'eval a vérifiée, régénérée par un script
export const VERIFIED_WEBSITES: readonly VerifiedWebsite[] = verifiedWebsites;
```

## Les sites hors catalogue

Une page d'un `UnsupportedWebsite` devient une lecture seulement si deux signaux indépendants de la page
s'accordent sur le chapitre, et si le titre du scan est confirmé. Une entrée fausse dans la bibliothèque coûte
plus cher qu'une lecture manquée : dans le doute, la page est ignorée, sans signalement.

- **La page parle de lecture.** Un mot de lecture (`manga`, `manhwa`, `webtoon`, `scan`, `komik`...) est un mot
  entier du titre, de l'URL ou d'un signal de la page, pluriel compris, ou il figure dans le nom d'hôte
  (`asuratoon`, `reaperscans`) : `scandal` ne parle pas de scan. Une marque d'une écriture sans espaces
  (`漫画`, `만화`, `манга`, `مانجا`) compte partout, comme un type JSON-LD de bande dessinée (`ComicSeries`).
  Pour le content script, le menu du site et le début du texte visible comptent aussi : un mot de lecture dans
  le texte des liens du site (`Tous les mangas`) ou dans le texte de la page (`Read the latest manga`), si ce
  même texte ne nomme aucun autre média (`Novels`). À défaut, l'adresse de la page de la série compte : le lien que
  `seriesPageUrlOf` trouve pour le titre reconnu, si ce titre figure dans le titre de l'onglet et si le premier
  segment de son chemin est un mot de lecture (`Witch Hat Atelier` lie `atsu.moe/manga/2VgNt` sur la page
  `Witch Hat Atelier - Chapter 99`). Le lien d'une autre série, d'un menu ou d'un autre site ne suffit pas.
- **La page ne parle d'aucun autre média.** Un mot d'un autre média (`anime`, `novel`, `wiki`, `podcast`...)
  compte partout dans le titre ou l'URL, même au milieu d'un mot (`kimcartoon`), et la page est ignorée, sauf
  dans un nom d'hôte qui nomme aussi une lecture (`tuttoanimemanga.net`) ou dont le chemin s'ouvre sur une lecture
  (`animeshinigami.com/manga/...`) : le titre et le chemin décident. Le
  segment du titre qui nomme le site et le slogan qui le suit ne comptent pas non plus (`Leitor de Mangás & Novels`
  sur `leitor.borutoexplorer.com.br`, `Nexcomic – Read Manga, Manhwa, Manhua & Novel in English`), mais le nom
  d'hôte, oui. Un
  nom de série qui contient un autre média ne l'excuse pas : `Solo Leveling Light Novel` est aussi un nom de série
  que le site reprend en lien. Aucun segment du chemin ne désigne autre chose qu'une lecture (`/course/`) : ces segments se
  comparent segment par segment.
- **La page est une lecture, pas un article sur elle.** Un mot d'article (`Review`, `Spoilers`, `Discussion`,
  `Forums`, `News`, `Release Date`, `Recap`, `Summary`, `Preview`, `Reaction`, `Explained`, `Leaks`, `Price Guide`...) dans le titre de l'onglet, `og:title`, le `h1` ou le fil d'Ariane désigne une
  critique, un fil de forum ou une actualité : la page est ignorée, même quand son site parle de manga
  (`Lookism Chapter 500: The fight we waited for — Manhwa Review Blog`, `Home > News > One Piece Chapter 1166`). Un
  mot d'article dans le chemin de l'URL aussi (`/news/`, `/comic-book-reviews/`, `/forum/`, `/threads/`). Le nom du
  site (`og:site_name`) ne compte pas : niadd.com se nomme `Manga Reviews` et sert des chapitres. Un nœud JSON-LD
  d'une autre sorte de page (`NewsArticle`, `Review`, `DiscussionForumPosting`, `TVEpisode`, `VideoObject`, `Product`,
  `SearchResultsPage`...) l'écarte aussi. `Article` et `BlogPosting` ne comptent pas : des sites de lecture les posent
  sur leurs chapitres.
- **La page montre des planches, pas de la prose.** Pour le content script, une page sans aucune grande image
  (`img` ou `canvas` d'au moins 300 × 300 px affichés) qui montre au moins trois longs paragraphes (200 caractères
  et plus) est un chapitre de roman ou un article : elle est ignorée, quel que soit son titre
  (`Manga Text Chapter - Vol. 1 - Chapter 1` sur une démo de thème de lecteur). L'import de l'historique ne
  connaît pas ces deux nombres et n'applique pas cette règle.
- **Le chapitre est celui que la page affiche.** Il vient d'une `ChapterMention` du titre de l'onglet, de
  `og:title`, du `h1`, du fil d'Ariane ou d'une option sélectionnée : `Chapter 12`, `Capítulo 12`,
  `Глава 12`, `Розділ 12`, `Bölüm 12`, `الفصل 12`, `第12話`, `12화`, `Capítulo #12`. Une lettre accentuée se lit composée, même si la page l'écrit
  en deux caractères (`i` suivi de l'accent aigu dans `Capítulo`). Après un mot de chapitre vient un séparateur, un
  qualificatif (`VF`, `Online`, `Next`, `مترجم`), un mot de liaison (`de`, `манги`) ou le numéro d'un volume (`Глава 129 Том 4`), jamais un mot de phrase
  (`Chapter 11 bankruptcy`), sauf si le mot de chapitre ouvre le texte ou un de ses segments : le nom du
  chapitre suit alors son numéro (`Shangri-La Frontier | CHAPTER 1 WHAT DO YOU PLAY GAMES FOR?`). Un numéro seul dans un texte d'en-tête (`Scan One Piece 1196`,
  `Sonic The Hedgehog #88`) est le chapitre si l'URL ou un autre élément de la page
  (`Issue 1` en JSON-LD pour `Knull (2026) #1 (of 5)`) porte le même numéro, si le texte n'a aucun mot de
  chapitre et si aucun mot ne le rattache à autre chose (`Page 2`, `Vol. 3`, `Saison 1`, `часть 2`). Le texte
  visible ne confirme pas un numéro seul : le résumé de la fiche d'un numéro le cite aussi
  (`Absolute Batman DC Go! Edition #12` et `Episode 12 - Batman and Alfred...`) ; une option sélectionnée réduite à un numéro est une page de liste, pas un chapitre. Le numéro de l'URL n'est jamais lu
  comme chapitre : c'est souvent un index (`episode_no=653` pour l'épisode 235) ou un identifiant collé
  (`chapter-58.826511`).
- **Un second signal confirme le même numéro.** L'URL (`/chapter-12`, `/c12`, `?ep=12`, `/12/`, `/12-5` pour 12.5) confirme un
  numéro affiché. Pour un texte d'en-tête (titre de l'onglet, `og:title` s'il diffère du titre, `h1`), un autre
  élément de la page confirme aussi : `h1`, titres de section (`h1` à `h3`), fil d'Ariane, JSON-LD, option
  sélectionnée, ou le début du texte visible s'il n'affiche que ce numéro, ou ce numéro et ses voisins (liens
  vers le chapitre précédent et le suivant), quel que soit le mot qui suit (`Глава 77 Палач`) : une liste de
  chapitres ne confirme rien. Un numéro affiché par le seul fil d'Ariane ou la seule option doit être confirmé par l'URL. Si
  l'onglet annonce un autre chapitre que la page, le chapitre confirmé gagne.
- **Le titre est confirmé.** Le premier candidat qui tient, dans l'ordre :
  1. le nom de série JSON-LD (`ComicSeries`, `Book`...) présent dans le texte qui affiche le chapitre ;
  2. le texte qui entoure la mention (avant elle, ou après elle derrière `|`, un mot de liaison ou le crochet qui
     la ferme : `[第287話] ワンパンマン - ＯＮＥ/村田雄介`, puis le premier morceau seul derrière `|` : `Ch.258 | D.Gray-Man | TAM`), sans le bruit (`Read`, `Free Reading`, `Lire`, `مانجا`, `Vol. 3`,
     `Scan VF`, `Pagina 1`, `Том: 2.`, la traduction entre parenthèses de `Lookism ( Makine)`, la série répétée de `One-Punch Man: One-Punch Man` ou `D.Gray Man D.Gray-man`), s'il figure dans un autre signal (un segment du chemin de l'URL, `h1`, titres de
     section, fil d'Ariane, JSON-LD, texte d'un lien du site comme le lien vers la page de la série) : deux segments
     du chemin ne confirment pas ensemble un titre à cheval sur les deux (`/the-strongest-player/` puis
     `/the-necromancer-familys-young-heir-chapter-33/`) ; le texte entier passe avant le texte sans le
     nom du site, car un site nommé d'après sa série commence son titre par la série
     (`Frieren - Beyond Journey's End - Chapter 147` sur `frierenmangafree.com`) ; un candidat qu'un signal
     reprend tel quel (un texte, le slug de la série dans l'URL) passe avant un candidat qu'un signal ne fait que
     contenir (`Punch 240 : Empereur Sauvage — One Punch-Man` sous `/read/one-punch-man/` : `One Punch-Man`, pas
     `Punch`) ;
  3. le titre de l'onglet, quand le chapitre est affiché ailleurs, confirmé par un texte qui dit plus que lui : un
     `og:title` ou un `h1` qui le recopie mot pour mot nomme la page, souvent le chapitre lui-même
     (`ملابس السباحة. | Team-X`) ;
  4. un seul des segments qui précèdent la mention ou qui suivent son propre segment
     (`Чёрный Клевер - Black Clover - Black Clover онлайн. Глава 393`, `第1話 / 押しかけギャルの中村さん - おりはらさちこ`), s'il figure dans un texte de la page (`h1`, titres de section, fil d'Ariane, JSON-LD,
     `og:title`) : l'URL ne confirme pas un segment, son slug ne garde souvent qu'une partie du titre
     (`cinderella-gray` pour `Uma Musume - Cinderella Gray`) ;
  5. un titre de section ou le texte d'un lien du site qui reprend exactement un segment du chemin de l'URL, hors
     du premier, sans les numéros, les identifiants (`r2311170`) ni les mots de chapitre qui l'entourent
     (`O Caçador de Destinos Rank F` pour `/comics/o-cacador-de-destinos-rank-f/capitulo/95`, `NANBA MG5` pour
     `/read/nanba-mg5/fr/16/136`) ;
  6. à défaut, un texte d'en-tête d'un seul tenant qui précède la mention (`Titre Chapter 12 - Site`).
- **Le nom du site n'est pas le titre.** Le nom du site, c'est son nom de domaine sans sous-domaine ni extension
  (`natsu` pour `natsu.one`, `zazaza` pour `a.zazaza.me`), son `og:site_name`, le début de celui-ci avant un slogan
  (`マグコミ｜マッグガーデン発のWEBマンガサイト`) ou le nom d'un nœud JSON-LD `WebSite`. Seul devant la mention, il
  reste le titre d'un site nommé d'après sa série (`One Piece - Manga Kapitel 1196` sur `onepiece.tube`).

L'import de l'historique ne connaît que le titre et l'URL : la même règle s'applique, avec l'URL pour seul second
signal. Le content script envoie en plus les `PageSignals`, qui confirment les pages à l'URL opaque
(`/chapter/8160d350-...`). Les mots, marques, qualificatifs, mots de liaison et bruits sont des tableaux du
domaine (`page-lexicon.ts`) : un nouveau cas s'y ajoute comme une entrée, pas comme une branche. Toute
modification se mesure avec `npm run eval:parser`.
