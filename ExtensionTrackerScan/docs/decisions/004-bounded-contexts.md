# 004. Découper le core en bounded contexts

**Contexte.** `core/domain/` mélangeait dans un seul dossier plat la bibliothèque, la lecture des pages, les couvertures,
la veille, les listes externes, le consentement et les diagnostics. `telemetry.ts` importait le modèle de cinq
d'entre eux, et n'importe quel use-case pouvait enregistrer la bibliothèque.

**Décision.** Un dossier par contexte, avec ses couches dedans. Une carte exécutable (`context-map.cjs`) liste ce que
chacun a le droit d'importer. [`context-map.md`](../standards/core/context-map.md) l'explique.

**Écarté.**
- Un paquet npm par contexte : un seul développeur, un seul déploiement, le contrôle d'imports suffit.
- Des événements entre contextes : tout tourne dans le même processus, un appel direct est plus simple à suivre.

**Conséquences.**
- Aucun changement pour le lecteur : ni le stockage, ni l'interface, ni les permissions ne bougent.
- Un correctif d'une version publiée avant le découpage part du commit de son archive, pas de `main`.
