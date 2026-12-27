# Ce que le code ne dit pas

Le code et ses contrôles font autorité : copie ce que tu vois, la CI refuse le reste. Le vocabulaire est dans
[`CONTEXT.md`](CONTEXT.md), les relations entre contextes dans [`context-map.cjs`](context-map.cjs).

Cette page ne garde que deux choses : le jugement qu'aucun contrôle ne remplace, et les choix qu'on pourrait défaire de
bonne foi. Une ligne qu'un test peut protéger devient ce test. La CI refuse plus de 800 mots.

## Juger

- **Où placer une règle ?** Si l'import de l'historique devait la suivre aussi, elle va dans le core. Si elle n'existe
  que pour un format ou un transport, dans le gateway ou le point d'entrée. Si elle n'existe que pour un écran, dans
  `service/`.
- **Une écriture est un use-case, une lecture non** : la page lit le port. L'agrégat décide, le use-case ne lit pas ses
  champs pour décider à sa place.
- **Une commande du domaine change l'état, une requête le lit.** Un résultat à plusieurs issues est une union
  discriminée, pas un tableau vide ni un booléen.
- **Une règle métier se teste par `execute()`**, avec un cas qui passe et un cas qui échoue. Seule une valeur construite
  à la frontière a sa propre spec.
- **Un use-case qui part sans que le lecteur l'ait demandé** lit d'abord son accord au suivi, avant tout autre port.
- **Un composant du design-system ajoute quelque chose à Material.** Sinon, appelle Material directement.
- **Les couleurs viennent des jetons `--app-*`**, avec un contraste de 4,5:1 pour un texte et de 3:1 pour une icône.

## Ne pas défaire

**Reconnaître et suivre**

- Dans le doute, rien n'entre dans la bibliothèque : une ligne fausse coûte plus cher qu'une lecture manquée. De même
  pour une fusion, une couverture, une alerte ou l'envoi vers une liste.
- `SeriesKey.match()` ne mesure pas de ressemblance entre titres : elle confondrait des suites et des remakes.
- Il faut 3 confirmations pour croire un site : à 2, une lecture fausse entrait seule. Le jeu de pages qui le montrait
  est perdu, `eval:trust` ne le verra pas.
- Un jeu de pages scellé juge une règle, il ne sert pas à la régler.
- Le chapitre est le numéro affiché. Celui de l'adresse est souvent un index.
- Un chapitre n'est nouveau que par rapport au même site : les autres numérotent autrement. Le lien « suivant » d'une
  page est souvent périmé.
- L'extension n'appelle pas l'API de MangaDex, qui demande un serveur intermédiaire.
- Un site ne reste au catalogue que s'il y est mieux lu que par l'analyse générique.

**Ne rien perdre**

- Le format de `chrome.storage` est un contrat public. Un nouveau format lit toujours l'ancien, dans le gateway.
- La popup et le service worker écrivent en même temps : la transaction est un verrou du navigateur, ouvert dans
  `execute()`. Écarté : tout envoyer au service worker (une frontière de plus par clic) et un proxy au câblage (il cache
  où elle commence).
- Dans la transaction, ni réseau ni autre transaction : la popup attendrait, ou se bloquerait. Elle n'annule rien, un
  premier enregistrement reste si le second échoue.
- Une visite de l'historique n'est livrée qu'une fois. La rejouer ressusciterait une série supprimée.
- La liste en ligne ne recule jamais, et une progression illisible n'est pas un 0.
- Un résumé de diagnostics perdu vaut mieux qu'un résumé envoyé deux fois.

**Chrome**

- Les écouteurs se posent tout de suite, au premier niveau de `background.ts` : Chrome ne rejoue l'événement du réveil
  qu'à eux.
- Une alarme qui existe ne se recrée pas : chaque réveil la repousserait.
- Ouvrir un onglet ou une fenêtre ferme la popup. Elle attend donc la fin de son écriture, et la connexion à une liste
  part du service worker.
- Une session MyAnimeList se renouvelle à la moitié de sa durée : son jeton de renouvellement expire en même temps
  qu'elle.

**Le lecteur et le Store**

- Changer ce que l'extension lit, contacte ou envoie augmente `DISCLOSURE_VERSION` : chacun est interrogé de nouveau.
- Les diagnostics ne sont jamais dits « anonymes » : un signalement porte l'adresse d'une page.
- La demande de note ne trie pas les avis et n'offre rien : le Store l'interdit.
- Aucun secret dans l'extension : le dépôt est public, les jetons vivent dans le relais.

**La forme du projet**

- Les contextes sont des dossiers vérifiés par la CI, sans paquets npm ni événements : un développeur, un seul
  processus.
- `verify:extension` rejoue des pages capturées, réseau coupé : les vrais sites changent et bloquent les robots.
