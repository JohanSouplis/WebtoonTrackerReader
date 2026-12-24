# Essai sur de vrais sites

Charge l'extension construite dans un Chromium à profil jetable, ouvre des chapitres publics de sites officiels,
puis vérifie la bibliothèque, les nouveaux chapitres, les notifications et l'import de l'historique.
Les messages destinés au relais sont détournés vers un serveur local : rien ne lui parvient.

Depuis `ExtensionTrackerScan/`, après `npm ci`, `npm run build` et `npx playwright install chromium` :

    HEADFUL=1 GAP=1500 node verify/real-sites/run.mjs dist/extension-tracker-scan/browser verify/real-sites/live-pages.json resultat.json
