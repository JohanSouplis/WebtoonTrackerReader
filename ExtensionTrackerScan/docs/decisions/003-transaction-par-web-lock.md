# 003. Une transaction explicite, par un verrou du navigateur

**Contexte.** La popup et le service worker chargent la bibliothèque puis l'enregistrent entière. Deux écritures en même
temps en perdaient une. La file en mémoire du service worker ne voyait pas la popup.

**Décision.** Un port `TransactionPerformerPort`, ouvert dans `execute()`, et un verrou `navigator.locks` dans son gateway.

**Écarté.**
- Envoyer toutes les écritures au service worker par message : une frontière de plus par action de la popup.
- Un proxy posé au câblage : il cache où la transaction commence.

**Conséquences.**
- Une écriture attend la précédente. Rien de lent n'a sa place dans la transaction.
- Pas de retour en arrière : `chrome.storage` ne le permet pas.
