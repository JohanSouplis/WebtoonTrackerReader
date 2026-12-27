# Fiche du Chrome Web Store : ce qu'il faut corriger

À faire dans le tableau de bord développeur, en même temps que l'envoi de la première version qui contient l'écran
d'accord. Les textes à coller sont en anglais, comme la fiche. Sources lues le 24/12/2026 : la
[fiche publique](https://chromewebstore.google.com/detail/tracker-reader-manga-webt/phpcbnalhbfngbciblccmpmmjlgdehjk)
(version 1.2.1), les [règles](https://developer.chrome.com/docs/webstore/program-policies/policies), leur
[mise à jour appliquée depuis le 1er août 2026](https://developer.chrome.com/blog/cws-policy-updates-2026), la
[FAQ sur les données](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) et l'aide sur les
[champs de confidentialité](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

## Ce qui est faux aujourd'hui

| Sur la fiche | Dans le code |
|---|---|
| « The developer has disclosed that it will not collect or use your data » | La version 1.2.1 lit déjà l'historique et envoie l'adresse et le titre des pages illisibles. Une donnée traitée seulement en local compte aussi, selon la FAQ. |
| Aucun lien vers une politique de confidentialité | Obligatoire dès qu'une extension traite des données. |
| La description ne parle ni de l'historique ni des diagnostics | La lecture de l'historique n'est permise que pour une fonction visible, décrite en évidence sur la fiche et dans l'interface. |

## 1. Lien de la politique

`https://github.com/JohanSouplis/WebtoonTrackerReader/blob/main/PRIVACY.md`

Le lien ne répond qu'une fois cette branche fusionnée dans `main`.

## 2. Données collectées

L'aide de Google ne donne pas la liste des cases. Celle-ci est de mémoire : compare-la au formulaire.

| Case | Cocher | Raison |
|---|---|---|
| Web history | **Oui** | Historique et adresses des pages ouvertes |
| Website content | **Oui** | Titre, début du texte, liens et images des pages |
| User activity | **Oui, par prudence** | Les décomptes disent comment le lecteur a répondu aux nouvelles séries |
| Location | Non | Vercel voit l'adresse IP comme tout hébergeur, le relais ne l'enregistre pas |
| Authentication information | **Oui** | Les jetons d'accès MyAnimeList, gardés sur l'appareil si le lecteur connecte son compte. Les cookies, eux, partent vers leur propre site sans que l'extension les lise |
| Identité, santé, finances, communications personnelles | Non | Rien de tel n'est recherché |

Les trois engagements (pas de vente, pas d'usage sans rapport, pas de crédit) restent à cocher : ils sont tenus.
MyAnimeList reçoit le titre des séries et le chapitre lu, seulement si le lecteur y connecte son compte, pour tenir
sa propre liste à jour : c'est la fonction qu'il a demandée, pas une vente ni un usage sans rapport.

## 3. Finalité unique

> Scan Tracker keeps track of the last chapter you read of each manga, manhwa or webtoon, tells you when a series you
> follow has a new chapter, and can carry your progress to your own MyAnimeList list.

## 4. Justification des permissions

| Permission | Texte |
|---|---|
| `history` | Finds the chapters the user has already read, and those read on their other synced devices, to fill the library. Read only after the user agrees on the consent screen. |
| Accès à tous les sites | Chapters are read on many sites, which change often. The extension reads the title, address and part of the content of the pages the user opens to recognize a chapter, and loads pages of the reading sites to find covers and new chapters. Only after the user agrees. |
| `storage` | Keeps the library, the settings and the consent answer on the device. |
| `unlimitedStorage` | Keeps a small cover picture for each series on the device. |
| `declarativeNetRequestWithHostAccess` | Sets the Referer header on the extension's own requests for cover images, which some image hosts require. It does not change the user's browsing. |
| `offscreen` | Parses the HTML of a series page to find its cover, because the service worker has no DOM. |
| `alarms` | Schedules the new chapter checks, the daily diagnostics summary and, if the user connected an account, the updates of their MyAnimeList list. |
| `identity` | Opens the sign-in page of MyAnimeList when the user clicks Connect, and receives the access token that lets the extension update their own list. It is not used to read the Google account of the user. |
| `notifications` (facultative) | Announces a new chapter, only if the user turns alerts on. |
| Code distant | No, all the code is in the package. |

## 5. Description

> Scan Tracker remembers the last chapter you read of each manga, manhwa or webtoon.
>
> **How it works.** Once you agree, it reads your browser history and the pages you open to recognize the chapters you
> read, and adds the series to your library. It checks the series you follow for new chapters.
>
> **MyAnimeList.** If you want, connect your account in About: your list there follows the chapters you read,
> and your progress never goes down. This is not an official MyAnimeList product.
>
> **Your data.** Nothing is read until you agree, and you can stop at any time. Your library stays in your browser. If
> you connect MyAnimeList, the titles and the chapters you read go to that service, and nowhere else. If you
> leave diagnostics on, the developer receives the address and title of the pages of supported sites that the extension
> could not read, with daily counts and errors, to fix them. No ads, no sale of data.

Les captures d'écran de la fiche sont aussi à vérifier : elles doivent montrer la version envoyée.

## 6. AniList et MyAnimeList

L'extension ne propose un service qu'une fois son identifiant client rempli dans
[`reading-lists.ts`](../ExtensionTrackerScan/src/app/core/reading-lists/domain/reading-lists.ts). Il est public. Un secret, lui, n'entre
jamais dans ce dépôt.

**La première version sort avec MyAnimeList seul** (choix de Johan, 2026-12-27), et tous les textes ne nomment que lui.
AniList attend son accord, demandé le 2026-12-25. Le jour où il arrive : remplir l'identifiant, nommer AniList dans
`PRIVACY.md`, l'écran d'accord, About et cette fiche, et augmenter `DISCLOSURE_VERSION`.

- **Adresse de redirection** à déclarer sur les deux services :
  `https://phpcbnalhbfngbciblccmpmmjlgdehjk.chromiumapp.org/`. Une extension chargée à la main a un autre identifiant,
  donc une autre adresse.
- **AniList** : <https://anilist.co/settings/developer>.
- **MyAnimeList** : <https://myanimelist.net/apiconfig>, avec le type « other » : les autres types donnent un secret.
- **Lire les [conditions de l'API AniList](https://docs.anilist.co/guide/terms-of-use) avant de créer l'identifiant.**
  Elles réservent l'usage gratuit aux projets non commerciaux et interdisent les services concurrents, dont les outils de
  suivi de mangas, sauf accord donné sur demande à ceux qui synchronisent les comptes AniList. Scan Tracker est un outil
  de suivi : demander cet accord à AniList. Le nom de l'extension ne doit pas contenir « AniList ».

## À savoir

- **Des messages sont lus par une personne et par une IA.** Google n'autorise un humain à lire des données que si
  l'utilisateur a accepté pour des données précises. L'écran d'accord nomme donc ces données et leurs lecteurs. C'est le
  point qu'un examinateur regardera le plus.
- **Les diagnostics sont activés au départ** sur l'écran d'accord : choix de Johan, le 24/12/2026. Pour changer : une
  ligne, `DEFAULT_REPORT_SETTINGS`.
- **Aucune durée de conservation n'est fixée** pour les messages reçus, et la politique le dit. En fixer une la rendrait
  plus solide.
- **Quand les données lues, leur usage ou leurs destinataires changent** : mettre à jour `PRIVACY.md`, l'écran d'accord,
  cette fiche, et augmenter `DISCLOSURE_VERSION`, qui redemande l'accord à tous.
