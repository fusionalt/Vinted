# Activer Jugia sur le compte partagé

Le site GitHub Pages contient le client. Pour les questions libres sur les appareils sans modèle local disponible, déploie la fonction du dossier supabase/functions/jugia dans le projet Supabase déjà utilisé par Juga.

1. Dans Supabase → Authentication → Users, copie le User UID du compte utilisé par Jules et Gatien.
2. Dans les secrets des Edge Functions de ce projet, ajoute MISTRAL_API_KEY (clé API de ton compte Mistral) et JUGIA_USER_IDS (UID du compte partagé, ou plusieurs UID séparés par des virgules). JUGIA_MODEL est facultatif. Le modèle par défaut est mistral-small-latest. Les appels utilisent le quota du compte Mistral.
3. Depuis la racine du dossier décompressé, avec la CLI Supabase connectée au projet, lance la commande ci-dessous. La fonction vérifie elle-même le jeton de chaque appel auprès de Supabase Auth puis contrôle le User UID autorisé.
   
   `supabase functions deploy jugia --project-ref wcctvhxevsdrvntevmwb --no-verify-jwt`

4. Publie les fichiers du site sur GitHub Pages et connecte-toi au compte autorisé. Ouvre Jugia et demande « Quels articles de mon stock devrais-je photographier ? ». Pour essayer une action, demande « Prépare une tâche pour photographier les polos pour Jules ». Vérifie le brouillon puis valide dans Juga.

Les clés restent dans les secrets Supabase. L’historique affiché reste en mémoire pour l’espace actif. Le modèle reçoit les huit derniers messages et un extrait de l’espace. Les pièces jointes, photos, identifiants de connexion et messages privés de la messagerie sont exclus du contexte automatique. Le texte saisi dans Jugia est transmis au moteur utilisé.
