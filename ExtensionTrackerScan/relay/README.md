# Relais Discord

L'extension est publique : tout ce qu'elle contient se lit. Elle poste donc ses messages à ce relais, une fonction
Vercel qui garde les adresses des webhooks Discord et leur transmet les messages.

| Adresse appelée par l'extension | Variable qui contient l'adresse du webhook |
|---|---|
| `/api/reports` : signalements et diagnostics | `DISCORD_REPORTS_WEBHOOK_URL` |
| `/api/proposals` : demandes d'ajout de site | `DISCORD_PROPOSALS_WEBHOOK_URL` |

Le relais ne transmet que le texte (`content`) et les encarts (`embeds`) d'un message, et bloque les mentions.

## Déployer sur Vercel

1. Crée un projet à partir de ce dépôt, avec `ExtensionTrackerScan/relay` comme **Root Directory** et « Other » comme
   framework.
2. Ajoute les deux variables ci-dessus, dans l'environnement **Production**, marquées **Sensitive**.
3. Déploie. Le journal affiche `Cannot find name 'process'` : c'est sans effet, le déploiement réussit.
4. Ouvre `https://<projet>.vercel.app/api/reports` dans le navigateur : la réponse attendue est une erreur 405, qui
   prouve que le relais répond. Rien ne part vers Discord.
5. Mets l'origine du relais (`https://<projet>.vercel.app`, sans `/` final) dans `RELAY_ORIGIN`, dans
   `src/app/core/gateways/discord-relay.ts`, puis publie l'extension.

Une variable modifiée ne prend effet qu'au déploiement suivant.

## Limite

Le relais est public : quelqu'un peut encore poster un message en passant par lui. Il ne peut plus lire l'adresse du
webhook, ni modifier ou supprimer celui-ci. En cas d'abus, supprime le webhook dans Discord ou mets le projet Vercel en
pause : les messages s'arrêtent, sans republier l'extension.
