# Juga 10.1

La 10.1 s'ajoute à la 10 décrite plus bas. Rien de plus à lancer dans Supabase : seul le site change.

## Outils en plus
- **Acheté en lot** : un prix payé, plusieurs articles. Juga répartit le coût selon les prix de vente, au centime près.
- **Vendre en lot** : sélectionne des articles dans Stock, donne le prix total. Un seul colis est créé et l'annulation remet tout en place.
- **Réponses prêtes** : sept messages pour les acheteurs, remplis avec l'article, à toucher pour copier. Tu peux les modifier et en ajouter.
- **Mesures à plat** : les bonnes mesures selon le vêtement, ajoutées toutes seules à l'annonce.
- **Preuve d'achat** : la photo du ticket, gardée avec l'article.
- **Vérifier un rangement** : sors un sac, touche ce que tu as en main. Ce qui manque passe dans « À retrouver ».
- **Son histoire** : sur chaque fiche, l'entrée en stock, les baisses de prix, la vente et le colis.
- **Tes records** et **Ta régularité** (Argent › Statistiques) : meilleur mois, vente la plus rapide, jours de vente sur un an.
- **Le film du mois** : le mois terminé en quelques écrans, avec une image à garder ou à partager.
- **Raccourcis** : L pour un lot, T pour le thème, 1 à 6 pour les pages, ? pour la liste. Sur téléphone, appui long sur « + ».

## Animations en plus
- **Vente enregistrée** : l'étiquette tombe sur la tringle et reçoit le tampon « Vendu ».
- **Objectif atteint** : une pluie d'étiquettes, une seule fois dans le mois.
- **Ouverture d'un article** : la photo s'agrandit depuis l'endroit touché.
- **Colis** : le carton se remplit, se ferme et reçoit son bordereau à chaque étape.
- **Thème** : la nouvelle couleur s'ouvre en rond depuis le bouton.
- **Listes, onglets, graphiques** : tout glisse à sa nouvelle place au lieu de sauter.
- **Fenêtres sur téléphone** : tire vers le bas pour fermer.
- Petites vibrations sur les téléphones qui le permettent (pas sur iPhone).

Rien ne tourne en boucle. Tout se coupe un par un dans Réglages › Animations.

# Juga 10

Réécrit de zéro. Mêmes données, nouveau site.

## À voir en premier
- **Le portant** : tes articles en vente pendent sur l'accueil, du plus récent au plus ancien. Des disques marquent 7, 15 et 30 jours. En jaune, ceux qui dorment.
- **Le bénéfice en grand**, par semaine, mois ou année, avec l'objectif et une estimation de fin de mois.
- **Chercher ou demander** (Ctrl K, ou la loupe) : un article, une page, « dépôt colis demain 14h », ou une question à Jugia.

## Nouveau
- **Bénéfice réel** : à la vente, tu peux noter l'envoi, le boost et l'emballage. Ils sont déduits partout.
- **Hors connexion** : tu continues à travailler, tout part quand le réseau revient. Si vous avez modifié le même article à deux, les changements sont réunis.
- **Démarrage immédiat** : Juga s'ouvre sur la copie de l'appareil, puis ne télécharge que ce qui a changé.
- **Annuler** après chaque vente, baisse, suppression ou modification.
- **Offre reçue** : tape le montant proposé, Juga dit d'accepter, de refuser ou combien proposer, avec la réponse à copier.
- **Étiquette de colis** au format thermique : l'acheteur, l'article et la date limite de dépôt.
- **Sauvegarde automatique** chaque semaine sur l'appareil (les 4 dernières), avec restauration.
- **Exemple rempli** sans compte, pour montrer Juga à quelqu'un.
- **Silhouettes de vêtements** de la bonne couleur quand il n'y a pas de photo.
- **Page de présentation** refaite, avec un essai du verdict d'achat (`vitrine.html`).

## Animations
Nouvel écran de lancement : les deux moitiés du logo se rejoignent, puis l'écran s'ouvre par là. Le logo tient en entier sur tous les téléphones. Aucune animation ne tourne en boucle. Chacune se coupe dans Réglages › Animations.

## Retiré
Les réglages de police, d'arrondis, de fond et de menu compact. Le thème, la couleur et la densité restent.

## Pour qui touche au code
Pas d'installation ni de compilation. `js/core` : règles et synchronisation. `js/ui` : composants. `js/pages` : un fichier par page. `js/features` : le reste. Tests : `node --test`.
