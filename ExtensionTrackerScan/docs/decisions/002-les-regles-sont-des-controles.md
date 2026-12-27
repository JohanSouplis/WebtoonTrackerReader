# 002. Une règle qui peut être un contrôle devient un contrôle

**Contexte.** Les standards étaient écrits et relus. Personne, humain ou IA, ne relit tout à chaque fois.

**Décision.** Les dépendances sont vérifiées par dependency-cruiser, le style et les interdits par ESLint, le format par
Prettier. Le message d'erreur dit quoi faire. Un nouveau contrôle est d'abord vu rouge sur une faute volontaire.

**Conséquences.**
- Une règle change à deux endroits : sa doc et son contrôle.
- Ce qui demande du jugement (un bon nom, une règle au bon endroit) reste à la relecture.
