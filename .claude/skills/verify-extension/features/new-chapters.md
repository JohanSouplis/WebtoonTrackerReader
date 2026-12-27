# Nouveaux chapitres

Une série suivie signale un chapitre plus récent que le dernier lu.

- **Chemin** : cloche « Follow » sur la ligne. La vérification passe toutes les 30 minutes au plus.
- **Preuve attendue** : `ringAlarm('check-new-chapters')`, puis le badge vaut `1` et la ligne montre « New · Ch. N ».
  Lire ce chapitre efface les deux.
- **Pièges** : une requête part toutes les 3 à 5 s, laisse le temps à la vérification. La page du chapitre suivant doit
  figurer dans `eval/new-chapters/responses.json`, sinon la veille finit en `failing`.
