# Architecture Angular

Source canonique pour : les couches Angular, la règle de dépendance, l'arborescence des features,
l'empaquetage des composants, les formulaires. L'état et le câblage : [`state.md`](state.md). Les niveaux de
composants : [`ui.md`](ui.md).

## Contexte

Angular 19 en composants standalone, avec Angular Material. Une seule application sert la popup de
l'extension (`index.html`) et sa page complète. Elle consomme le core (`src/app/core/`) : ses use-cases pour
écrire, ses ports pour lire, ses types pour afficher.

**La popup et l'onglet partagent une mise en page.** Chrome plafonne une popup à 800 × 600 px et la dimensionne
d'après son contenu : la popup s'ouvre sur `index.html?popup`, et `main.ts` pose alors la classe `is-popup` qui
fixe le document à 750 × 600 px. Hors popup (un onglet), l'application occupe la fenêtre, centrée. Dans les deux
cas, la navigation, les filtres et le tri restent en place, seule la liste défile, et la pagination reste visible.
Sous 560 px de large, les composants passent à la ligne au lieu de déborder. Le routeur lit le hash
(`index.html#/`) et `index.html` n'a pas de `<base href>` : une navigation garde `index.html` dans l'adresse, et
recharger un onglet de l'extension retrouve toujours le fichier.

**Le front a son propre métier d'écran, il ne vole pas celui du core.** Filtrer les favoris, tronquer un
titre trop long ou trier par date de lecture sont des règles d'écran. Fusionner une lecture, valider une note
ou reconnaître un site appartiennent au core : le front en affiche le résultat.

## Les couches d'une feature

| Couche | Contenu | Interdits |
|---|---|---|
| `service/` | ViewModels (`*.vm.ts`), règles d'écran pures (`*.rules.ts`), ports propres à Angular (`*.port.ts`) | tout import Angular, `chrome.*`, tout gateway |
| `gateways/` | Gateways des ports propres à Angular, avec leur variante in-memory | toute décision |
| `ui/` | pages, templates, organisms, store d'écran (`*.store.ts`) | appel direct à un gateway, atom ou molecule (ils vivent dans `design-system/`) |

**Règle de dépendance** : `ui → service`, `ui → core`, `gateways → service`. `service/` ne dépend que du
core. `ui/` n'importe jamais `gateways/`, ni `core/gateways/`.

Un port propre à Angular n'existe que pour une action qui ne touche aucune donnée métier : demander la
permission des notifications, ouvrir les avis de l'extension dans un onglet. Toute écriture métier est un use-case du core
([`../core/use-case.md`](../core/use-case.md)).

## Arborescence

```
src/app/angular/
  app.config.ts · app.routes.ts
  injection-tokens.ts                les InjectionToken des ports (SCAN_REPOSITORY, COVER_REPOSITORY...)
  shell/
    shell.providers.ts               la demande de note, les nouvelles séries à confirmer (la bibliothèque et About),
                                     le consentement au suivi et le choix des rapports (l'amorçage et About),
                                     le recorder des diagnostics et l'ErrorHandler de l'application
    service/                         store-listing.port.ts
    gateways/                        chrome-store-listing.gateway.ts · in-memory-store-listing.gateway.ts
                                     telemetry-error-handler.gateway.ts (une erreur de la popup devient un diagnostic)
    ui/pages/app-shell/              app-shell.page.ts · .html · .css   (composant d'amorçage)
    ui/organisms/nav-bar/            nav-bar.component.ts · .html · .css   (barre de navigation)
    ui/organisms/tracking-consent/   l'écran de consentement
    ui/organisms/tracking-notice/    l'encart « Tracking is off », ou le consentement illisible et « Retry »
  design-system/
    atoms/      bell-toggle/ · monogram/ · cover/ · relative-date/ · qr-code/
    molecules/  search-field/ · banner/ · inline-edit/
  features/
    scan-list/                       onglet « Library », route ''
      scan-list.providers.ts
      service/  scan-row.vm.ts · scan-list-view.vm.ts · scan-filters.rules.ts · scan-sort.rules.ts
                pending-series.vm.ts
                cover-backfill.port.ts · notification-permission.port.ts · library-changes.port.ts
      gateways/ chrome-runtime-cover-backfill.gateway.ts · in-memory-cover-backfill.gateway.ts
                chrome-notification-permission.gateway.ts · in-memory-notification-permission.gateway.ts
                chrome-storage-library-changes.gateway.ts · in-memory-library-changes.gateway.ts
      ui/
        pages/      scan-list/       scan-list.page.ts · .html · scan-list.store.ts
        organisms/  scan-filters/ · scan-sort-bar/ · scan-rows/ · new-chapter-settings/ · rate-prompt/
                    merge-picker/ · pending-series/ · continue-on-phone/
    add-website-pattern/             onglet « Request a site », route 'add_website_pattern'
      add-website-pattern.providers.ts
      service/  site-request.rules.ts
      ui/
        pages/      add-website-pattern/     add-website-pattern.page.ts · .html · add-website-pattern.store.ts
        organisms/  website-proposal-form/ · verified-websites/
    about/                           bouton « About » (i), route 'about'
      about.providers.ts
      service/  reading-list-view.vm.ts · reading-list-sync.port.ts
      gateways/ chrome-runtime-reading-list-sync.gateway.ts · in-memory-reading-list-sync.gateway.ts
      ui/
        pages/      about/           about.page.ts · .html · about.store.ts
        organisms/  about-sections/ · reading-lists/
  shared/ui/                         organisms, templates et stores partagés par 2 features ou plus
    tracking-consent/                tracking-consent.store.ts (l'amorçage et About)
```

- **Feature-first** : l'arbre annonce les onglets de l'extension, pas la technique.
- Les noms de dossiers sont imposés, mais un dossier n'est créé que s'il a du contenu.
  `add-website-pattern` n'a pas de `gateways/` : il lit la liste des sites vérifiés du core et écrit par
  `ProposeWebsiteUseCase`.
- Le composant d'amorçage est traité comme une page : il injecte, il ne porte aucun markup métier.
- **Rien ne s'affiche avant le consentement au suivi.** Le composant d'amorçage affiche une seule chose à la fois,
  selon `TrackingConsentStore` : rien pendant le chargement, « Retry » si la lecture échoue, l'écran de consentement
  sans navigation ni `<router-outlet>`, ou l'application. Sans `<router-outlet>`, aucune page ne se construit et
  aucune ne lit ni ne déclenche rien. Après la réponse, l'application ouvre la page de l'adresse.
- En développement (`ng serve`), le suivi est accepté d'office ; `?consent-not-asked` montre l'écran de consentement.
  About y propose AniList et MyAnimeList sans les contacter ; `?reading-lists` montre un compte connecté et une session
  expirée.

## Un composant, un dossier

Tout composant vit dans un dossier à son nom, qui ne contient que lui et sa spec. Son markup, ses styles et
sa classe sont trois fichiers séparés : pas de `template:` ni de `styles:` en ligne. Les types du contrat d'un
composant (configuration d'input) vivent dans un `<composant>.types.ts` de son dossier.

```
❌ src/app/angular/scanTab/scan-tab.component.ts      dossier en camelCase, composant fourre-tout
✅ src/app/angular/features/scan-list/ui/pages/scan-list/scan-list.page.ts
```

## Formulaires

- La page possède le `FormGroup`. Un organism reçoit la valeur et émet la saisie, il ne crée pas de
  formulaire.
- Une règle de saisie qui vaut aussi hors de l'écran (une note de 1 à 10) vit dans un Value Object du core.
  Une règle propre à l'écran est une fonction pure de `service/*.rules.ts`.
- `service/` ignore `FormGroup` et `ValidatorFn`. La page fait le pont.

## Où placer une règle

La question du core décide d'abord : [`../core/architecture.md`](../core/architecture.md), « Où placer une
règle ». Si la règle est une règle d'écran, une seconde question tranche :

> **Le store ou un second composant a-t-il besoin de cette règle ?**
> - **Oui** : fonction pure dans `service/*.rules.ts`. Exemple : `filterScans(scans, filters)`.
> - **Non, elle n'existe qu'à cause de CE composant** (ouvert ou fermé, focus, tronqué) : dans le composant.

## Dette identifiée

- `src/app/angular/port/` mélange un port de données (`storage.interface.ts`, à remplacer par
  `ScanRepository` du core) et des ports d'interface.
- `src/app/gateway/` contient des gateways Angular (`@Injectable`) qui appellent le domaine. Ils
  deviennent des gateways du core ou de `shell/gateways/`.
- `AddWebsitePatternComponent` tient une copie de la liste des sites
  (cf. [`../core/domain-model.md`](../core/domain-model.md), « Le catalogue des sites »).
