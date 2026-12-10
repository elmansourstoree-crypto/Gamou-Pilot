# Gamou Pilot — fonctionnement et prise en main

## État actuel

La version actuellement publiée est une démonstration statique. Les interactions stockées dans le navigateur ne sont pas partagées entre plusieurs téléphones ou responsables. Le dépôt contient un début de serveur MySQL/Drizzle et une table `users`, mais pas encore de base de données opérationnelle pour le Gamou.

## Parcours prévu pour l’édition locale

1. **Le coordinateur crée l’événement** : nom, date du 12 décembre 2026, lieu (Parcelles Assainies, Unité 9) et plafond indicatif de 999 invités.
2. **Il organise le comité** : commissions, responsables et équipes terrain. Les accès sont nominatifs et attribués par rôle.
3. **Les responsables ajoutent les actions** : échéance, équipe, priorité, statut et blocage éventuel.
4. **Avant et pendant la nuit** : mise à jour du programme, de la logistique et du compteur global d’arrivées. Le compteur ne stocke pas les noms des invités.
5. **En cas de problème** : un membre autorisé signale un incident opérationnel avec lieu, niveau et état. L’outil ne remplace pas les services d’urgence.
6. **Après l’événement** : le coordinateur clôture les actions et prépare un bilan financier et opérationnel.

## Rôles proposés

- **Propriétaire / coordinateur** : configure l’événement, ajoute les membres, gère les budgets et les modules.
- **Responsable d’équipe** : gère les actions et la logistique de son équipe.
- **Agent terrain** : consulte les consignes, met à jour les actions de son équipe et signale un incident.
- **Lecture seule** : consulte les informations autorisées.

## Base et sécurité

- Fournisseur envisagé : Supabase (PostgreSQL et Auth), relié au projet Vercel.
- Les droits doivent être appliqués par PostgreSQL RLS, pas seulement masqués dans l’interface.
- Les clés secrètes (service role / mot de passe PostgreSQL) ne doivent jamais être préfixées `VITE_`, commitées dans Git ou partagées dans le chat.
- Les personnes invitées dans l’événement sont les seules à accéder à ses données.
- Mode hors-ligne reporté après la première version partagée.

## Configuration de la ressource

1. Dans Vercel, ouvrir le projet `Gamou-Pilot` puis **Integrations / Marketplace**.
2. Ajouter Supabase et le relier au projet Vercel existant. Vérifier le compte et les conditions tarifaires du fournisseur avant confirmation.
3. Dans Supabase, configurer l’URL de production (`https://gamou-pilot.vercel.app`) dans les URL autorisées d’authentification.
4. Ne pas exécuter de migration tant que l’application cliente n’est pas configurée pour Supabase ; appliquer la migration après validation des variables de projet.
5. Créer les variables publiques `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans les environnements Vercel utilisés par le projet. Ne jamais créer de variables `VITE_` contenant une clé secrète.

Le schéma initial préparé se trouve dans `supabase/migrations/202612090001_initial_gamou_schema.sql`. Il comprend les événements, membres/rôles, équipes, tâches, compteur d’arrivées, programme, logistique, budget et signalements, avec des règles RLS.
