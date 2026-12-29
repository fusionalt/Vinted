# Rappels de colis même quand Juga est fermé

Ce que ça fait : toutes les 15 minutes, un petit serveur (une « fonction » Supabase) regarde tes colis vendus et pas encore déposés.
- Quand un colis a dépassé **la moitié du délai** : 1 notification.
- Quand il est **en retard** : 1 autre notification.
- Jamais deux fois la même, et rien entre 22 h et 8 h (le rappel arrive à 8 h).

Tout le monde qui utilise le compte reçoit les rappels, sur chaque appareil où ils sont activés.

Durée de l'installation : environ 15 minutes, une seule fois. Les noms des menus Supabase peuvent changer un peu : cherche le plus proche.

## 1. Mettre le nouveau Juga en ligne
Envoie tout le contenu du zip sur GitHub, comme d'habitude.

## 2. Créer les tables
Supabase › **SQL Editor** › nouvelle requête › colle tout le fichier `sql/notifications.sql` › **Run**.
Tu dois voir « Success ».

## 3. Fabriquer les clés
Ouvre `https://TON-SITE/notifications-setup.html` (ton adresse Juga, avec `notifications-setup.html` à la fin) › **Générer les clés**.
Laisse la page ouverte : tu en as besoin aux étapes 4 et 6.

## 4. Créer les 4 secrets
Supabase › **Edge Functions** › **Secrets** › ajoute un par un les 4 secrets affichés sur la page :
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`.

## 5. Créer la fonction
Supabase › **Edge Functions** › **Deploy a new function** › **Via Editor**.
- Nom : `colis-rappel` (exactement).
- Remplace tout le code par le contenu de `supabase/functions/colis-rappel/index.ts`.
- **Deploy**.
- Dans les réglages de la fonction, **désactive « Verify JWT »** (ou « Enforce JWT verification »).
  C'est normal : la fonction vérifie elle-même qui l'appelle (secret pour la tâche planifiée, connexion pour le bouton Test).

## 6. Lancer la vérification toutes les 15 minutes
Sur la page des clés, clique **Copier le SQL** (partie 2), colle-le dans Supabase › **SQL Editor** › **Run**.
Si Supabase dit que `pg_cron` ou `pg_net` n'existe pas : **Database › Extensions**, active les deux, puis relance.

## 7. Activer sur chaque appareil
Dans Juga (connecté, pas en mode invité) › **Réglages › Ventes et colis** › « Rappels même quand Juga est fermé » › **Activer sur cet appareil**, puis **Envoyer un test**.
- **iPhone / iPad** : il faut iOS 16.4 ou plus récent. Ajoute d'abord Juga à l'écran d'accueil (Partager › « Sur l'écran d'accueil »), puis ouvre Juga **depuis l'icône** pour activer.
- **Android / ordi** : Chrome, Edge ou Firefox. Sur ordi, le navigateur doit tourner (même en fond) pour recevoir.

## Si ça ne marche pas
- Le bouton Test dit « serveur pas installé » : l'étape 5 n'est pas faite ou le nom n'est pas exactement `colis-rappel`.
- « Secrets manquants » : vérifie l'orthographe des 4 noms à l'étape 4.
- Le test marche mais pas les vrais rappels : dans SQL Editor, lance
  `select status_code, content from net._http_response order by id desc limit 3;`
  Ça montre la réponse du serveur aux derniers passages. Une erreur s'affiche en clair.
- Tu as régénéré les clés : refais les étapes 4 et 6, puis réactive chaque appareil.

## Ce qu'il faut savoir
- Les messages des notifications sont chiffrés de bout en bout : Apple ou Google les transportent sans pouvoir les lire.
- La clé privée et le CRON_SECRET restent dans Supabase. Ils ne sont jamais dans le code sur GitHub.
- Pour la version gratuite de Supabase, 1 appel toutes les 15 minutes, ça fait environ 3 000 appels par mois. C'est très en dessous des limites, mais vérifie les limites actuelles de ton offre.
