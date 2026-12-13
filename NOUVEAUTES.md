# Juga : nouveautés

## Version 9

Installation : suis `INSTALLER-V9.md` (site, base, deux fonctions Supabase).

**Animations (nouveau réglage Réglages › Animations)**
- Plus aucune animation en boucle. Les chiffres ne repartaient de zéro à chaque synchronisation : c'est corrigé (la sauvegarde de la checklist tournait en rond avec Supabase).
- Nouvel écran de lancement : le logo n'est plus coupé sur téléphone.
- Chiffres qui défilent à l'ouverture d'un onglet et quand une valeur change.
- Changement d'onglet en fondu, cartes en cascade.
- Lumière qui suit le curseur (ordinateur) et effets au survol.
- Chaque animation se coupe à part, ou toutes d'un coup (« Aucune »).

**Étiquettes de rangement pour imprimante thermique**
- Formats 50 × 30, 40 × 30, 62 × 29 mm (Brother), ticket 57 mm, ou planche A4.
- Une étiquette par page, noir pur, QR code net, aperçu en taille réelle.

**Synchronisé entre téléphone et ordi**
- L'objectif du mois est enregistré avec le budget du compte. L'ancien objectif de l'appareil est repris automatiquement.
- Les cases cochées de « Aujourd'hui » sont partagées entre les appareils.

**Équipe**
- Chaque compte Juga est l'espace d'une équipe : ses données ne sont visibles que par elle.
- Un nouveau compte demande les prénoms des deux membres au premier lancement.
- Réglages › Équipe : renommer les membres (articles, tâches, apports et dépenses suivent ; les anciens messages gardent l'ancien prénom).
- Ventes « En commun » : réparties entre les deux membres dans les stats par personne (50/50 par défaut, réglable). Les cartes affichent aussi le bénéfice.
- Tâches : vrai état « En cours ». Colonnes À faire, En cours, Fait, avec les boutons Commencer, Pause, Terminer.

**Ventes**
- Baisse automatique des prix (Réglages › Ventes et colis) : après X jours en vente, −Y %, jamais sous le coût d'achat et les frais. Chaque baisse apparaît dans Aujourd'hui › « Prix à changer sur Vinted », car Juga ne peut pas modifier Vinted.
- Jugia rédige l'annonce : bouton « ✧ Rédiger avec Jugia » à l'étape Annonce du nouvel article.
- Bilans par notification à 21 h : du jour, de la semaine (le dimanche) et du mois (le dernier jour). Chacun peut être coupé dans les réglages.

**Rangement**
- Étiquettes QR (Mon stock › « Étiquettes de rangement ») : une étiquette par sac ou bac, à imprimer. Scannée avec l'appareil photo du téléphone, elle ouvre la liste de ce qu'il contient.

**Administratif**
- Récap annuel : ventes, chiffre d'affaires, coût, bénéfice, détail par mois, marques ; impression en PDF et export CSV.
- Alerte DAC7 sur le tableau de bord à l'approche de 30 ventes ou 2 000 € dans l'année (par compte Vinted, réglable).

**Page vitrine**
- `vitrine.html` : page de présentation de Juga, avec un bouton qui ouvre directement la création de compte.

**Limites à connaître**
- Les étiquettes QR ont besoin d'internet la première fois (le générateur de QR codes se télécharge).
- Le renommage de l'équipe et les tâches « En cours » demandent d'avoir lancé `juga-v9.sql`.
- Les bilans ne partent que vers les appareils où les rappels de colis sont activés.

## Version 3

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

## Version 8 : tableau de bord allégé

- Quatre blocs au lieu d'une longue page : **la carte des chiffres**, **À faire aujourd'hui**, **Dernières ventes** et **Argent qui dort**.
- La carte des chiffres montre au choix le bénéfice, le chiffre d'affaires ou le nombre de ventes, sur la semaine, le mois ou l'année. Elle compare avec la période précédente au même moment. L'anneau montre l'objectif de bénéfice du mois : un clic dessus permet de le modifier.
- « À faire aujourd'hui » reprend la checklist de l'onglet Aujourd'hui (les cases cochées sont les mêmes) et ajoute les rendez-vous du jour.
- « Argent qui dort » liste les articles en vente depuis trop longtemps. Le bouton « Baisser de 10 % » baisse tous les prix d'un coup, après confirmation, sans jamais descendre sous le coût d'achat.
- Sur téléphone, « À faire aujourd'hui » passe en premier.
- Rien n'est supprimé : les anciennes statistiques (courbes, marques, sources, top des articles) sont repliées en bas, dans « Statistiques détaillées ».

## Version 6 : rappels de colis même quand Juga est fermé

- Un serveur Supabase vérifie les colis toutes les 15 minutes et envoie une notification sur les téléphones et ordis activés : à la moitié du délai, puis en cas de retard. Pas de notification entre 22 h et 8 h.
- Un clic sur la notification ouvre Juga sur Expéditions.
- À activer dans Réglages › Ventes et colis, appareil par appareil, avec un bouton « Envoyer un test ».
- **Il faut l'installer une fois dans Supabase** : suis `NOTIFICATIONS.md` (environ 15 minutes).

## Version 5 : les autres onglets

**Aujourd'hui (checklist du jour)**
- Un anneau montre ta progression du jour : tâches faites sur tâches du jour.
- La liste est rangée par catégorie : colis à expédier, réservations à relancer, prix à baisser, photos à préparer, articles à mettre en vente.
- Tu coches une ligne quand c'est réglé. Une tâche qui disparaît d'elle-même compte aussi comme faite (exemple : colis déposé, article vendu).
- À droite : l'agenda du jour et le bénéfice du mois par rapport à ton objectif.

**Expéditions**
- Même page qu'avant, avec des couleurs : vert = dans les temps, orange = plus de la moitié du délai écoulée, rouge = en retard.
- Une barre montre le temps déjà consommé sur le délai.

**Budget (porte-monnaie + enveloppes)**
- Carte porte-monnaie : solde, reste après envies, apports, ventes, dépensé et plafond du mois.
- Graphique en cascade : apports + ventes − dépensé − en route = solde, puis − envies.
- Liste des mouvements : ventes, apports et dépenses mélangés, du plus récent au plus ancien.
- Les colonnes Envies / En route / Reçus deviennent des enveloppes, avec la part de l'argent entré.

**Messagerie**
- Avatars G / J. Les messages qui se suivent sont regroupés.
- Fil d'activité mélangé au chat : ventes, colis déposés et livrés, nouveaux articles des 14 derniers jours. Filtre Tout / Messages / Activité.
- Bouton « 📎 Article » pour joindre un article du stock : il s'affiche en carte dans la conversation et dans le panneau « Partagé dans la conversation ».
- Réponses rapides : un clic les ajoute au message, rien n'est envoyé tout seul.

**Planning**
- Une couleur par type : Achat bleu, Photos rose, Expédition vert, Autre jaune. Une couleur choisie à la main reste prioritaire.
- Nouvelle vue Liste (4 semaines, jour par jour). C'est la vue par défaut sur téléphone.
- Panneau à gauche : mini-calendrier du mois, filtres par type et par personne, « À venir ».

**Tâches et apports**
- Tâches en 3 colonnes : À attribuer, En cours (tâche attribuée à quelqu'un, pas finie), Fait.
- Équilibre des apports Gatien / Jules, avec ce qu'il faudrait verser pour être à égalité.
- Une carte par personne : tâches faites, ventes, chiffre d'affaires des ventes, apports.

## Limites à connaître

- **Rappels de colis** : depuis la version 6, ils marchent aussi Juga fermé, une fois le serveur installé (voir NOTIFICATIONS.md). Sur iPhone, il faut ajouter Juga à l'écran d'accueil et avoir iOS 16.4 ou plus.
- **Détourage** : il marche bien sur un fond uni (mur, drap, sol clair). Sur un fond chargé ou de la même couleur que le vêtement, il faut corriger à la baguette ou au pinceau.
- **Verdict et prix conseillés** : ils se basent sur VOS ventes des 12 derniers mois. Avec moins de 5 ventes du même article, Juga affiche « à confirmer » : prends-le comme un repère, pas comme une certitude.
- **Glisser-déposer (Colonnes)** : il marche à la souris. Sur iPhone et iPad, utilise le bouton « ⋯ » de la carte.
- **Ventes passées** : elles ne sont pas suivies automatiquement, pour ne pas créer des dizaines de colis « en retard ». Utilise « Suivre une vente passée ».

- **Checklist du jour** : la progression est gardée sur l'appareil (pas synchronisée entre téléphone et ordi). Elle repart à zéro chaque jour.
- **En cours (Tâches)** : il n'y a pas d'état « en cours » dans la base. Une tâche attribuée et pas terminée est considérée comme en cours.
- **Articles joints dans la messagerie** : le message contient un code [#numéro]. Les anciennes versions de Juga l'affichent comme du texte normal.
- **Stats par personne** : elles comptent seulement les articles rangés dans l'espace Gatien ou Jules. Les ventes « En commun » ne sont attribuées à personne.

## Mettre en ligne

1. Sur GitHub, ouvre le dépôt du site, puis **Add file → Upload files**.
2. Glisse **tout le contenu** du dossier, y compris le dossier `assets/`, puis valide (« Commit changes »).
3. Attends 1 à 2 minutes que GitHub Pages se mette à jour.
4. Recharge Juga deux fois : l'app garde une copie hors ligne, le deuxième chargement prend la nouvelle version.
