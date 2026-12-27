# Lecture d'un chapitre

Ouvrir un chapitre ajoute la série à la bibliothèque, ou avance son chapitre.

- **Chemin** : ouvrir la page. L'extension la lit après 5 s, puis à chaque changement de titre.
- **Preuve attendue** : `scans` contient la série, le chapitre et l'adresse, et la popup montre la ligne.
- **Pièges** :
  - deux sites qui publient la même série donnent une seule ligne : choisis des séries différentes ;
  - sur un site non vérifié, la série attend dans `series-suggestions` au lieu d'entrer dans `scans` ;
  - une action de la popup pendant qu'un chapitre s'enregistre doit garder les deux : `holdNextLibrarySave` retient
    l'enregistrement du service worker le temps de cliquer.
