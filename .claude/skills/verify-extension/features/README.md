# Carte des fonctionnalités

Ce que fait l'extension pour le lecteur, comment il y arrive et le parcours qui le prouve. Mets la ligne à jour avec
le comportement. « Aucun » est un trou connu : complète-le quand tu touches à la fonctionnalité.

| Fonctionnalité | Chemin du lecteur | Parcours dans la vraie extension | Autre preuve |
|---|---|---|---|
| [Accord au suivi](consent.md) | Installation, ou popup, puis « Agree and start tracking » | `nothing is stored or sent…`, `stop tracking…` | `verify:ui` |
| [Lecture d'un chapitre](reading.md) | Ouvrir un chapitre et y rester 5 s | `chapters opened at the same time…`, `pages that are not chapters…` | `eval:parser` |
| Site qui a changé | Ouvrir un chapitre qui n'est plus reconnu : rien ne change à l'écran, seul le nom du site part dans le résumé quotidien | `a chapter its site no longer…` | specs |
| Mise à jour de l'extension | Chrome la met à jour seul | `a library stored by version 1.2.1…`, `about names the version…` | specs des gateways |
| [Nouveaux chapitres](new-chapters.md) | Cloche « Follow », puis badge et lien « New · Ch. N » | `a followed series…` | `eval:new-chapters` |
| [Liste MyAnimeList](reading-list.md) | About, puis « Connect MyAnimeList » | `a connected MyAnimeList list…` | `verify:ui`, specs |
| Nouvelles séries à confirmer | Carte au-dessus de la bibliothèque | Aucun | `verify:ui`, `eval:trust` |
| Renommer, fusionner, supprimer, annuler | Menu d'une ligne | `undoing a deletion…`, `renaming a series to…` ; annuler une fusion : aucun | `verify:ui`, specs |
| Import de l'historique | Automatique après l'accord | Aucun | specs |
| Couvertures | Automatique ; une couverture introuvable envoie le nom du site dans le résumé quotidien | `covers that are not found…` ; couverture trouvée : aucun, images non capturées | specs |
| Site inconnu à envoyer | Ouvrir un chapitre illisible sur un site où aucune série n'a été trouvée, puis onglet « Request a site » (point sur l'onglet) : « Send » ou « Dismiss » | `the reader sends in one click…` ; envoi raté : aucun | `verify:ui`, specs |
| Demander un site | Onglet « Request a site », adresse saisie | Aucun | `verify:ui` |
