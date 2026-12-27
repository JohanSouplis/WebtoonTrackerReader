# Liste MyAnimeList

Une fois son compte connecté, la liste du lecteur suit les chapitres qu'il lit, sans jamais reculer.

- **Chemin** : About, puis « Connect MyAnimeList », la page de connexion et « Allow ».
- **Preuve attendue** : lire un chapitre envoie une recherche puis un `PATCH` avec ce chapitre. Relire un chapitre plus
  bas n'envoie rien. « Disconnect » efface `list-account:myanimelist`.
- **Pièges** :
  - MyAnimeList est simulé, et la fenêtre de connexion de Chrome (`chrome.identity`) est remplacée par un accord
    immédiat, car sa première page échappe au rejeu du web. La vraie connexion s'essaie à la main, avec une extension
    qui porte la clé du Store : sinon son identifiant diffère et MyAnimeList refuse l'adresse de retour ;
  - seules les lectures faites après la connexion partent, et l'heure de lecture est stockée à la seconde ;
  - AniList est codé mais éteint : aucun parcours ne le couvre.
