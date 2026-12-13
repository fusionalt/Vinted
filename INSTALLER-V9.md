# Installer Juga v9

Compte environ 15 minutes. Fais les étapes dans l'ordre.

## 1. Mettre le site en ligne
Sur GitHub, ouvre le dépôt du site, puis **Add file → Upload files**. Glisse **tout le contenu** du dossier `juga-v9` (dossiers `assets/` et `supabase/` compris), puis **Commit changes**. Attends 1 à 2 minutes.

## 2. Mettre à jour la base
Supabase › **SQL Editor** › nouvelle requête › colle tout le fichier `juga-v9.sql` › **Run**. Tu dois voir « Success ».

Sans cette étape, les boutons « Commencer » des tâches et le renommage de l'équipe affichent un message d'erreur.

## 3. Mettre à jour la fonction des rappels (pour les bilans)
Supabase › **Edge Functions** › `colis-rappel` › remplace tout le code par celui de `supabase/functions/colis-rappel/index.ts` › **Deploy**.
« Verify JWT » doit rester désactivé, comme avant.

## 4. Mettre à jour Jugia (pour les annonces)
Supabase › **Edge Functions** › `jugia` › remplace le code par celui de `supabase/functions/jugia/index.ts` › **Deploy**.
Pour que Jugia marche aussi sur les comptes d'autres équipes, mets `*` dans le secret `JUGIA_USER_IDS`. Attention : leurs demandes utiliseront alors ton quota Mistral.

## 5. Recharger Juga
Recharge Juga deux fois sur chaque appareil : le deuxième chargement prend la nouvelle version.

## Vérifier
- Réglages › Ventes et colis › « Recevoir un bilan maintenant » › Jour : une notification arrive.
- Tâches et apports : crée une tâche, attribue-la, puis clique « ▶ Commencer ».
- Ouvre `vitrine.html` à la fin de l'adresse de ton site pour voir la page vitrine.
