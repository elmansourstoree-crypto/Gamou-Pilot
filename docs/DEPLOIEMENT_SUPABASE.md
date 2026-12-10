# Connexion Supabase — Gamou Pilot

## État de cette version

Cette version inclut Supabase Auth (création/connexion par e-mail), la création initiale de l'événement, le compteur d'arrivées partagé et une première gestion des invitations par adresse e-mail. L'application prépare l'invitation mais n'envoie pas elle-même d'e-mail : le propriétaire doit transmettre l'adresse invitée au membre. Les tâches, équipes, programme, logistique et budget de l'interface restent des exemples ou des données locales : ne pas les utiliser comme registre opérationnel.

## Variables d'environnement

Dans Vercel, le client Vite attend ces variables pour **Production**, **Preview** et **Development** :

- `VITE_SUPABASE_URL` — URL du projet Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — clé Publishable du projet.

La clé Publishable et l'URL peuvent être incluses dans le navigateur. Ne jamais mettre une clé Secret/Service role dans une variable `VITE_`.

Pour lancer en local, créer `.env.local` à la racine du projet (fichier ignoré par Git) et y définir ces deux variables. Ne jamais committer ce fichier.

## Authentification Supabase

Dans **Authentication → URL Configuration** :

- Site URL : `https://gamou-pilot.vercel.app`
- Redirect URLs : `https://gamou-pilot.vercel.app/**` et `http://localhost:3000/**`

Le fournisseur e-mail doit rester activé. Si la confirmation e-mail est activée, l'utilisateur doit cliquer le lien reçu avant de se connecter.

## Base de données

Le schéma initial a été appliqué dans le projet existant `gamou-pilot-db`. Comme il a été exécuté manuellement dans SQL Editor, l'historique automatique des migrations peut toujours afficher "No migrations". Vérifier les tables dans Table Editor.

Après l'application initiale, appliquer une fois le durcissement `supabase/migrations/202612100001_lock_down_membership_writes.sql` (déjà confirmé exécuté), puis appliquer `supabase/migrations/202612100002_event_member_invitations.sql` une fois avant de déployer la version avec la page Membres. Enfin, appliquer `supabase/migrations/202612100003_list_my_events_rpc.sql` une fois avant de déployer le correctif de chargement : cette RPC liste uniquement les événements de l'utilisateur connecté. Ne pas relancer les migrations déjà exécutées.

## Installation et compilation

Le projet utilise pnpm. Avec Corepack :

```cmd
corepack pnpm install --frozen-lockfile
corepack pnpm run check
corepack pnpm test
corepack pnpm run build:static
```

Vercel doit déployer le dossier client avec le script de build déjà configuré au niveau du projet. Les fichiers `package.json` et `pnpm-lock.yaml` ont été mis à jour.
