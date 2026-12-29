# Installer Juga 10.1

> Tu as déjà installé la 10 ? Fais seulement les étapes 3 et 5.

Compte environ 10 minutes. Tes articles, ton budget et tes messages restent où ils sont : la v10 lit les mêmes données.

## 1. Garder une copie, au cas où
Dans ton Juga actuel, télécharge une sauvegarde depuis les réglages. Garde aussi `juga-v9.zip`.

## 2. Mettre à jour la base
Supabase › **SQL Editor** › nouvelle requête › colle tout le fichier `sql/MISE-A-JOUR.sql` › **Run**. Tu dois voir « Success ».
Ce fichier contient la mise à jour v9 et la v10. Tu peux le relancer sans risque.

## 3. Mettre le site en ligne
Sur GitHub, ouvre le dépôt du site › **Add file › Upload files** › glisse **tout le contenu** du dossier `juga-v10` (les dossiers `assets`, `css`, `js` compris) › **Commit changes**. Attends 1 à 2 minutes.
Les anciens fichiers de la v9 peuvent rester dans le dépôt : ils ne sont plus utilisés.

## 4. Mettre à jour les rappels (si tu les utilises)
Supabase › **Edge Functions** › `colis-rappel` › remplace le code par `supabase/functions/colis-rappel/index.ts` › **Deploy**. « Verify JWT » reste désactivé.
Sans cette étape, les bilans envoyés oublient les nouveaux frais de vente. La fonction `jugia` n'a pas changé.

## 5. Recharger
Ouvre Juga, puis recharge deux fois sur chaque appareil.
Mettez à jour **les deux téléphones le même jour** : un appareil resté en v9 ne connaît pas les frais de vente et afficherait un autre bénéfice.

## Vérifier
- L'accueil montre tes articles sur le portant.
- Le nombre d'articles dans **Stock › Tout** est le même qu'avant.
- En bas à gauche (ou dans Menu sur téléphone) : « Tout est enregistré ».

## Revenir en arrière
Remets les fichiers de `juga-v9.zip` sur GitHub. La base fonctionne avec les deux versions.
