# TaxiLibre - Monorepo

Application professionnelle de type Uber (Taxi/VTC) avec Backend NestJS/Express, Mobile Expo, et Dashboards Web React.

## Démarrage Rapide (Développement)

### 1. Prérequis
- Docker Desktop installé et démarré.
- Node.js v18+.

### 2. Démarrer les services (Base de données & Redis)
À la racine du projet, lancez :
```bash
docker-compose up -d
```
Cela démarrera PostgreSQL (port 5432) et Redis (port 6379) avec les configurations nécessaires.

### 3. Lancer l'application
Vous pouvez utiliser les configurations "Run" de l'IDE (Android Studio / IntelliJ) ou lancer manuellement :

- **Backend** : `npm run backend:dev`
- **Passager Web** : `npm run passenger:web`
- **Chauffeur Web** : `npm run driver:web`
- **Admin Dashboard** : `npm run admin:dev`
- **Tout lancer en parallèle** : `npm run dev:all`

## Structure du Projet
- `apps/mobile` : Application Expo (Variantes Passager et Chauffeur).
- `apps/passenger-web` : Interface web pour les passagers.
- `apps/driver-web` : Interface web pour les chauffeurs.
- `apps/admin-dashboard` : Tableau de bord pour les administrateurs.
- `backend` : API REST & WebSocket (Express/Sequelize).
- `shared` : Constantes, types et thèmes CSS partagés.

## Déploiement production

Pour publier la plateforme (web + backend + mobile Android/iOS/iPadOS), voir
**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. Résumé :

```bash
cp .env.example .env
cp .env.production.example .env.production   # remplir les secrets
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

Les 3 apps web sont buildées en images nginx autonomes, le backend expose
`/api/*` et `/socket.io/*` via une gateway TLS par sous-domaine, et les apps
mobiles se publient via EAS Build (`eas build --profile passenger-production`
/ `driver-production`).

## Notes sur Tailwind CSS v4
Les applications web utilisent Tailwind CSS v4. Le thème est défini dans `shared/theme.css` et importé dans chaque `index.css`.
