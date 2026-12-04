# SMG - SaaS Multiservice Gabon

Plateforme web multi-tenant responsive pour les commerçants, artisans et établissements gabonais.

## Prérequis

- Node.js 22+
- npm 10+
- Un projet Supabase avec les chaînes de connexion PostgreSQL

## Démarrage

```bash
cp -n .env.example apps/api/.env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Avant de démarrer, renseignez dans `apps/api/.env` (sans remplacer vos autres variables locales) les valeurs de connexion de votre projet Supabase :

- `DATABASE_URL` : chaîne du pooler Supavisor (port 6543) pour l’API.
- `DIRECT_URL` : chaîne PostgreSQL directe (port 5432), utilisée par Prisma pour les migrations.

Récupérez les chaînes dans **Supabase → Project Settings → Database → Connection string**. Gardez les identifiants privés et encodez les caractères spéciaux du mot de passe dans l’URL.
`npm run db:migrate` applique les migrations existantes au projet Supabase; il ne copie pas les données d’une ancienne base MySQL.

Applications :
- Web : http://localhost:5173
- API locale : http://localhost:4001/api/health
- Compte démo : `owner@demo.ga` / `Demo2026!`

## Utiliser les modules

1. Connectez-vous avec le compte démo.
2. Depuis le tableau de bord, cliquez sur **Voir mes modules** ou choisissez **Mes modules** dans le menu.
3. Cliquez sur **Ouvrir le module** pour entrer dans un service actif.
4. Depuis le catalogue, cliquez sur **Activer ce module** pour l’ajouter à vos espaces actifs. Il apparaît ensuite dans le menu latéral.
5. Pour concevoir votre propre module, cliquez sur **Créer un module** (ou **Nouveau module**), donnez-lui un nom, ajoutez ses champs, vérifiez l’aperçu puis cliquez sur **Créer et ouvrir le module**. Le module privé s’ouvre immédiatement; utilisez **Ajouter** pour enregistrer vos premières données.

Le Studio propose des champs texte, texte long, nombre/montant, date, oui/non, liste de choix, téléphone gabonais et e-mail. Les données de chaque formulaire sont validées par l’API et associées au tenant courant. Les modules métier natifs qui ne sont pas encore livrés sont signalés dans leur espace; le Studio permet dès maintenant de créer des formulaires métier personnalisés.

## Structure

```text
apps/web       Application React / TypeScript / Tailwind
apps/api       API Express / Prisma / Supabase PostgreSQL
packages/shared Schémas Zod et types partagés
prisma         Migrations et données de démonstration
```

## État du développement

- Le socle multi-tenant, l'authentification, le catalogue, l'activation des modules, le Studio de création et les fiches dynamiques sont en place.
- Les trois modules actifs du compte démo (Boutique, Cahier des dettes, Rendez-vous) disposent de formulaires de base.
- Les autres modules sont visibles dans le catalogue et leur réalisation métier détaillée reste à venir.
- Les paiements Mobile Money et notifications réelles ne sont pas branchés; aucune clé fournisseur n'est requise pour le développement local.
- Le stockage de fichiers, les exports PDF/CSV et la facturation SaaS complète restent à réaliser aux étapes suivantes.# smg
