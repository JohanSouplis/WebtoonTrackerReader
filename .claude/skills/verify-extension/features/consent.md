# Accord au suivi

Tant que le lecteur n'a pas accepté, l'extension ne lit, n'enregistre et n'envoie rien.

- **Chemin** : l'installation ouvre l'écran d'accord dans un onglet, la popup le montre aussi. « Agree and start
  tracking » démarre le suivi, About puis « Stop tracking » l'arrête.
- **Preuve attendue** : avant l'accord et après l'arrêt, un vrai chapitre ouvert laisse `scans` vide. Avant l'accord,
  `network.txt` ne liste aucune requête de l'extension.
- **Pièges** : attends plus de 5 s sur la page, sinon « rien enregistré » ne prouve rien. Après l'accord, l'import de
  l'historique peut ajouter les chapitres ouverts avant : c'est voulu.
