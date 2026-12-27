# 001. Vérifier sur l'extension construite et des pages réelles capturées

**Contexte.** Les tests Jest et les scénarios d'interface n'exécutent jamais le service worker, le content script et le
stockage de Chrome ensemble. Les vrais sites changent, bloquent les robots et ne sont pas joignables depuis la CI.

**Décision.** `npm run verify:extension` charge le build de production dans Chromium et rejoue des pages réelles
capturées, réseau coupé. La CI le lance sur chaque pull request.

**Conséquences.**
- Un parcours rouge veut dire que l'extension est cassée, pas qu'un site a changé.
- Une page qui a changé depuis sa capture passe inaperçue. Les signalements des lecteurs restent nécessaires.
