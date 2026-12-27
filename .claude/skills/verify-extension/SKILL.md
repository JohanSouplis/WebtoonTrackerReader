---
name: verify-extension
description: Vérifie Scan Tracker en vrai. Charge l'extension construite dans Chromium, rejoue de vraies pages de chapitres capturées et garde les preuves (captures, stockage, réseau). À utiliser avant de déclarer fini tout changement sous ExtensionTrackerScan/src/, pour reproduire un bug signalé et avant une publication sur le Store.
---

# Vérifier l'extension

Toutes les commandes partent de `ExtensionTrackerScan/`.

## Lancer

```bash
npm ci
npm run verify:extension -- --trace off                       # construit, puis tous les parcours
npm run verify:extension -- --trace off -g "new chapter"      # un seul parcours
```

Dans un conteneur Claude, préfixe par `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. Chaque parcours a son propre
Chromium et son profil jetable, fermés à la fin : rien à nettoyer, et aucun Chrome de Johan n'est touché.

## Choisir quoi lancer

| Changement | Commandes |
|---|---|
| Tout changement sous `src/` | `verify:extension` et `npx jest --maxWorkers=2` |
| Interface | en plus `npm run verify:ui -- --trace off` (bibliothèque de démonstration, sans extension) |
| Reconnaissance des pages | en plus `npm run eval:parser`, comparé à `main` |
| Identité, confiance, nouveaux chapitres | en plus `eval:identity`, `eval:trust`, `eval:new-chapters` |

Un comportement neuf que voit le lecteur ajoute son parcours ici, dans la même pull request. Un bug signalé
s'écrit d'abord en parcours rouge.

## Prouver

Les preuves restent dans `verify/.evidence/<parcours>/`, et dans l'artefact `verify-extension-evidence` de la CI :

- `NN-<étape>.png` : ce que voit le lecteur. **Ouvre ces images**, un test vert ne dit pas que l'écran est juste.
- `*.storage.json` : ce que l'extension a enregistré.
- `network.txt` : ce qu'elle a envoyé, ce qui n'était pas capturé, ses erreurs.

Puis essaie de casser le changement : deux actions en même temps, une page relue, un ancien format stocké.
Dans le compte rendu, donne les parcours lancés, les preuves regardées et ce qui n'a pas été vérifié.

## Ce que ça ne prouve pas

- **Les sites en ligne.** Les pages sont reconstruites depuis les signaux relevés en octobre 2026, réseau coupé.
  Un site qui a changé depuis passe quand même. Pour un vrai site, ouvre-le dans un navigateur et relève ses signaux.
- **Les images de couverture**, qui ne sont pas capturées, les notifications Windows et la synchronisation de Chrome
  entre appareils.

## Piloter

`verify/extension/extension.ts` fournit `extension` à chaque parcours : `agreeToTracking()`, `read(url)`,
`openPopup()`, `library()`, `stored(clé)`, `badge()`, `ringAlarm(nom)`, `prove(étape, page)`. `capturedPageOf(site)`
donne une vraie page. La carte des fonctionnalités est dans [`features/`](features/README.md).
