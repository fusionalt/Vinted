# Juga v3 : nouveautés

## Ce qui change

**Identité JUGA**
- Le logo garde son bleu. Il passe en blanc en thème sombre.
- Nouvelles icônes : favicon « J », icône d'app pour l'écran d'accueil de l'iPhone et de l'iPad (dossier `assets/`).
- Les anciens fichiers `juga-logo.png` et `juga-icon.png` (2 Mo) ne servent plus.

**Tableau de bord**
- Les 4 cartes du haut ont chacune leur couleur : bleu (accent) pour le chiffre d'affaires, violet pour les articles vendus, vert pour le bénéfice, ambre pour le panier moyen.
- Chaque carte a une icône, une courbe remplie, une évolution ▲▼ et un détail : période précédente, répartition du stock et taux d'écoulement, marge sur ventes, meilleure vente.
- Animations : les courbes se dessinent et les barres se remplissent à l'ouverture.

**Interface**
- Nouveau thème clair et sombre, plus sobre et plus lisible.
- Le menu est regroupé en 4 rubriques : Pilotage, Stock et ventes, Achats, Équipe.
- Sur iPhone et iPad, une barre d'onglets en bas donne accès à Accueil, Stock, Ajouter, Colis et Menu.

**Réglages** (bouton ⚙ en bas du menu)
- Apparence : thème clair, sombre ou automatique, couleur d'accent (9 choix ou couleur libre), fond, police, arrondis, densité, style du graphique, menu large ou en icônes.
  L'apparence est enregistrée sur chaque appareil : Gatien et Jules peuvent avoir chacun la leur.
- Ventes et colis : nombre de jours avant l'alerte « article qui dort », pourcentage de baisse de prix suggérée, délai d'expédition (48 h par défaut).
  Ces règles sont communes aux deux comptes (enregistrées avec le budget).

**Expéditions** (nouvelle page)
- Après chaque vente, une fiche colis s'ouvre avec 4 étapes : emballer, bordereau, déposer, livré.
- Un compte à rebours s'affiche. Le colis passe en retard au-delà du délai.
- Les colis à envoyer apparaissent sur le tableau de bord, dans « Aujourd'hui » et dans le badge du menu.
- Un bouton copie un message prêt à envoyer à l'acheteur.
- « Suivre une vente passée » ajoute au suivi une vente déjà enregistrée.

**Stock**
- Filtres combinés : marque, taille, état, articles qui dorment, articles sans photo.
- Chaque filtre actif s'affiche en étiquette, qu'on peut retirer d'un clic.

**Atelier photo**
- Détourage plus précis, avec un réglage de sensibilité.
- Baguette : touche un morceau de fond resté visible pour l'effacer.
- Contours adoucis.
- Cadrage automatique : l'article est centré en portrait 3:4 ou en carré.
- Photos enregistrées environ 3 fois plus légères.

**Mon stock (nouvelle mise en page)**
- Panneau de filtres à gauche : statut, marque, taille, état, catégorie, âge en stock, « Qui dorment », « Sans photo ». Chaque choix affiche le nombre d'articles, et tu peux en cocher plusieurs.
- Trois affichages : Liste (tableau), Galerie (photos) et Colonnes. En Colonnes, sur ordinateur, tu fais glisser une carte pour changer son statut.
- Barre « depuis combien de jours » en couleur : bleu, puis orange, puis rouge.
- Coche plusieurs articles pour les baisser de 10 %, les réserver, les mettre en vente ou les supprimer d'un coup. Le total coût, prix et marge s'affiche en bas.
- Clique sur le nom d'un article pour ouvrir sa fiche.

**Nouvel article (assistant en 4 étapes)**
- Photos, puis Infos, puis Prix, puis Annonce. Tu peux cliquer sur une étape pour y aller directement.
- À droite, un aperçu de l'annonce comme sur un téléphone, avec le pourcentage de fiche remplie.
- À l'étape Prix, Juga montre tes ventes comparables et propose 3 prix : prudent, médiane, haut.
- Si un champ obligatoire manque, Juga t'emmène à la bonne étape.

**Verdict d'achat + panier de chine**
- Gros champ pour le prix demandé, et une jauge Passer / Négocier / Acheter qui bouge en direct.
- Les ventes comparables sont affichées en points sur une ligne, avec ton prix pour comparer.
- Message de négociation prêt à copier.
- « Ajouter au panier de chine » : les articles repérés sont classés du plus rentable au moins rentable, dans la limite de ton budget. C'est la même liste que le Comparateur, donc elle est synchronisée entre ton téléphone et ton ordi.

## Limites à connaître

- **Rappels de colis** : la notification ne s'affiche que quand Juga est ouvert. Sur iPhone, il faut d'abord ajouter Juga à l'écran d'accueil.
  Pour recevoir un rappel quand l'app est fermée, il faudrait un serveur (Supabase Edge Function + Web Push). Ce n'est pas encore fait.
- **Détourage** : il marche bien sur un fond uni (mur, drap, sol clair). Sur un fond chargé ou de la même couleur que le vêtement, il faut corriger à la baguette ou au pinceau.
- **Verdict et prix conseillés** : ils se basent sur VOS ventes des 12 derniers mois. Avec moins de 5 ventes du même article, Juga affiche « à confirmer » : prends-le comme un repère, pas comme une certitude.
- **Glisser-déposer (Colonnes)** : il marche à la souris. Sur iPhone et iPad, utilise le bouton « ⋯ » de la carte.
- **Ventes passées** : elles ne sont pas suivies automatiquement, pour ne pas créer des dizaines de colis « en retard ». Utilise « Suivre une vente passée ».

## Mettre en ligne

1. Sur GitHub, ouvre le dépôt du site, puis **Add file → Upload files**.
2. Glisse **tout le contenu** du dossier, y compris le dossier `assets/`, puis valide (« Commit changes »).
3. Attends 1 à 2 minutes que GitHub Pages se mette à jour.
4. Recharge Juga deux fois : l'app garde une copie hors ligne, le deuxième chargement prend la nouvelle version.
