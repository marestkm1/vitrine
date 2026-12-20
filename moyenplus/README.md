# MOYENPLUS — serveur en ligne

Le serveur central : comptes, droits, synchronisation, base de données. Il sert aussi l'appli web (téléphones, navigateurs).

## Mise en ligne sur Render
1. Dépôt GitHub (ex. `TCHEA1/moyenplus`) contenant ce dossier.
2. Base PostgreSQL gratuite sur Neon.tech ou Supabase → copier l'adresse `postgresql://…`.
3. Render → New → **Web Service** → relier le dépôt. Build : `npm install` · Start : `node server.js`.
4. Variables d'environnement :
   - `DATABASE_URL` = adresse PostgreSQL (**obligatoire**, sinon les données s'effacent au redémarrage)
   - `SECRET` = longue phrase aléatoire
   - `SUPERADMIN_LOGIN` / `SUPERADMIN_PASSWORD` = ton compte super administrateur
5. L'adresse obtenue (ex. `https://moyenplus.onrender.com`) est celle que les enseignants et le logiciel Windows utilisent.
   Si elle est différente, change `DEFAULT_SERVER` en haut de `public/app.js` (et dans le logiciel Windows) ; sinon il suffit de la taper une fois à la connexion.

## Établissements et abonnements (50 000 FCFA / an)
- Super administrateur → Établissements et abonnements → Nouvel établissement : essai gratuit de 7 jours par défaut.
- À réception du paiement : « Valider un paiement » (montant, Wave/Orange/MTN/Moov/espèces, référence) → abonnement actif 1 an (ajouté à la date de fin actuelle s'il n'a pas encore expiré).
- Menu Paiements : historique et total encaissé, export Excel.
- 30 jours avant l'échéance, l'administrateur de l'établissement voit un rappel avec ton numéro WhatsApp. À l'expiration, plus personne de l'établissement ne peut se connecter ; les données sont conservées.

## Dépôt des moyennes sur SIGFNE (DESPS)
Menu « Dépôt SIGFNE » : charger le fichier Excel téléchargé sur agfne.sigfne.net → MOYENPLUS le remplit par matricule avec les moyennes récupérées et rend le même fichier → sur la plateforme : Importer un fichier → vérifier → Enregistrer. Le code établissement se renseigne dans Paramètres ; la correspondance matières ↔ codes (FRANCAIS, MATHS, PHYSIQUE…) se règle sur la même page.

## Hors connexion
- Logiciel Windows et téléphones (après installation de l'appli depuis Chrome) : tout est saisi sur l'appareil, puis envoyé en ligne automatiquement quand Internet revient.
- La toute première connexion d'un appareil doit se faire avec Internet (pour récupérer les classes et les élèves).

Conçu par Coach Examen CI – Service Informatique — TCHEA MARES, 07 48 88 46 37.
