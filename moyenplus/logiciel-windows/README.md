# MOYENPLUS — logiciel Windows (v1.0.0)

Appli de bureau autonome : interface et données sur l'ordinateur, **fonctionne sans Internet**,
et envoie automatiquement toutes les saisies au **serveur en ligne** dès que la connexion revient.
Conçu par Coach Examen CI – Service Informatique — TCHEA MARES, 07 48 88 46 37.

- Première connexion : avec Internet (adresse du serveur pré-remplie : https://moyenplus.onrender.com, modifiable à l'écran de connexion).
- Ensuite : notes, moyennes, appel, cahier de textes hors ligne. Le badge en haut indique « Hors ligne · n » puis « Synchronisé ».
- À la fermeture, MOYENPLUS prévient s'il reste des saisies non envoyées (elles restent sur l'ordinateur).

Saisie des moyennes : Notes → « Saisir les moyennes » → taper la moyenne → Entrée (ou Valider) → l'élève suivant s'affiche ; Précédent / Suivant ; grille pour aller directement à un élève.

Développement : `npm install`, `npm start`, `npm run dist` (dossier win-unpacked puis `makensis build/installer.nsi`).
Le serveur en ligne est livré à part (dossier moyenplus-serveur).
