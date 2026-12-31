# TaxiLibre — Guide de déploiement production

Ce document couvre le déploiement de la plateforme complète :

| Plateforme | Stack | Cible |
|---|---|---|
| Web passager | React + Vite → nginx | `passenger.<domain>` |
| Web chauffeur | React + Vite → nginx | `driver.<domain>` |
| Dashboard admin | React + Vite → nginx | `admin.<domain>` |
| API + temps réel | Express + Socket.io | `api.<domain>` |
| Base de données | PostgreSQL + PostGIS | interne (conteneur) |
| Cache / files | Redis | interne (conteneur) |
| Mobile | Expo / React Native | Google Play + App Store (iPhone **et iPad**) |

Toutes les applications sont **cross-platform** : le code web fonctionne à
l'identique sur Windows, macOS et Linux (navigateur) ; le mobile couvre
Android, iOS et iPadOS via Expo.

---

## 1. Architecture de production

```
                 ┌─────────────────────────────┐
   Navigateurs ─▶│  gateway (nginx, TLS)       │
                 │  passenger. / driver. /     │
                 │  admin. / api.<domain>      │
                 └──────┬──────────┬───────────┘
                        │          │
              ┌─────────▼──┐  ┌────▼─────────┐
              │ 3 cont.    │  │ backend      │
              │ nginx SPA  │  │ Express+Sock │
              └────────────┘  └──┬───────┬───┘
                                 │       │
                            ┌────▼───┐ ┌─▼────┐
                            │PostGIS │ │Redis │
                            └────────┘ └──────┘
```

---

## 2. Déploiement web + backend (Docker)

### 2.1 Prérequis

- Docker + Docker Compose v2 sur le serveur (Ubuntu recommandé, fonctionne aussi
  sur Windows/macOS via Docker Desktop).
- Un nom de domaine avec 4 enregistrements DNS pointant vers le serveur :

  ```
  passenger.taxilibre.com  A  → <IP serveur>
  driver.taxilibre.com     A  → <IP serveur>
  admin.taxilibre.com      A  → <IP serveur>
  api.taxilibre.com        A  → <IP serveur>
  ```

### 2.2 Configuration

```bash
cp .env.example .env                        # identifiants DB/Redis (racine)
cp .env.production.example .env.production  # secrets applicatifs
```

Généérer des secrets forts :

```bash
openssl rand -hex 48   # JWT_SECRET / JWT_REFRESH_SECRET
openssl rand -hex 32   # mots de passe DB / Redis
```

Renseigner dans `.env.production` : `CORS_ORIGINS` (les 3 domaines web),
`STRIPE_*`, `GOOGLE_MAPS_API_KEY`, et les services optionnels (Twilio, Firebase,
SMTP) si utilisés.

### 2.3 TLS

Déposez les certificats dans `gateway-nginx/ssl/` :

```
passenger.taxilibre.com.crt / .key
driver.taxilibre.com.crt    / .key
admin.taxilibre.com.crt     / .key
api.taxilibre.com.crt       / .key
```

Le plus simple est **Caddy** ou **certbot** devant nginx, ou un certificat
wildcard `.taxilibre.com`. Alternative sans TLS : remplacez `listen 443 ssl`
par `listen 80` dans `gateway-nginx/nginx.conf` (non recommandé en production).

### 2.4 Build & lancement

```bash
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml logs -f backend
```

Vérification :

```bash
curl https://api.taxilibre.com/health
curl -I https://passenger.taxilibre.com
```

### 2.5 Migrations & seed (premier démarrage)

```bash
docker compose -f docker-compose.prod.yml exec backend npm run migrate
docker compose -f docker-compose.prod.yml exec backend npm run seed   # optionnel
```

### 2.6 Mise à jour

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

---

## 3. Déploiement mobile (Android / iOS / iPadOS)

Les apps mobiles sont dans `apps/mobile` (Expo). Deux variantes sont gérées par
la variable `APP_VARIANT` : `passenger` et `driver`.

### 3.1 Prérequis

```bash
npm install -g eas-cli
eas login                    # compte Expo
```

### 3.2 Configuration des URLs API

Les apps lisent `EXPO_PUBLIC_API_URL` et `EXPO_PUBLIC_WS_URL`
(`apps/mobile/src/config/api.js`). Définissez-les dans `apps/mobile/.env` :

```
EXPO_PUBLIC_API_URL=https://api.taxilibre.com
EXPO_PUBLIC_WS_URL=wss://api.taxilibre.com
```

### 3.3 Builds de production

```bash
cd apps/mobile

# Android + iOS — passager
eas build --platform all --profile passenger-production

# Android + iOS — chauffeur
eas build --platform all --profile driver-production
```

- **Android** : produit un `.aab` prêt pour Google Play.
- **iOS** : produit un build pour l'App Store. `ios.supportsTablet: true`
  dans `app.config.js` couvre **iPhone et iPad** (iPadOS) avec la même app.

### 3.4 Publication stores

```bash
# Google Play ( après liaison du service account )
eas submit --platform android --profile production

# App Store Connect
eas submit --platform ios --profile production
```

Pour itérer sans store : `eas build --profile passenger-preview` produit un APK
Android / build iOS installable en interne.

### 3.5 Identifiants déjà configurés

| Variante | Bundle ID / package |
|---|---|
| Passager | `com.taxilibre.passenger` |
| Chauffeur | `com.taxilibre.driver` |

---

## 4. Déploiement alternatif : Vercel / Netlify (frontends seuls)

Si vous préférez ne pas gérer nginx pour les 3 apps web :

1. Build local : `npm run build` (à la racine) produit `apps/*/dist`.
2. Déployez chaque `dist/` comme site statique.
3. **Important** : les URLs API sont figées au build — passez
   `VITE_API_URL` / `VITE_API_BASE_URL` / `VITE_WS_URL` au moment du build
   (voir `docker-compose.prod.yml` pour les valeurs exactes par app).
4. Configurer les redirections SPA (`/* → /index.html`) côté hébergeur.

Le backend + DB + Redis restent à déployer sur un VPS ou service container
(Fly.io, Railway, ECS — voir `infrastructure/` pour le Terraform AWS existant).

---

## 5. Variables d'environnement — récapitulatif

| Variable | Où | Rôle |
|---|---|---|
| `VITE_API_URL` | build passenger-web | base axios (endpoints incluent `/api/v1`) |
| `VITE_WS_URL` | build passenger-web | URL Socket.io |
| `VITE_API_URL` | build driver-web | **inclut** `/api/v1` (`…/api/v1`) |
| `VITE_API_BASE_URL` | build admin-dashboard | base axios **sans** `/api/v1` |
| `EXPO_PUBLIC_API_URL` | mobile | API REST |
| `EXPO_PUBLIC_WS_URL` | mobile | Socket.io (`wss://`) |
| `DATABASE_URL` | backend | PostgreSQL/PostGIS |
| `REDIS_*` | backend | cache, adapter Socket.io, rate-limit |
| `JWT_*` | backend | auth |
| `CORS_ORIGINS` | backend | origines web autorisées |
| `STRIPE_*` | backend | paiements |
| `GOOGLE_MAPS_API_KEY` | backend | cartes/géoloc |

---

## 6. Checklist avant mise en ligne

- [ ] DNS des 4 sous-domaines configuré
- [ ] Certificats TLS installés dans `gateway-nginx/ssl/`
- [ ] `.env` + `.env.production` remplis avec de vrais secrets (jamais commités)
- [ ] `docker compose -f docker-compose.prod.yml up -d --build` OK
- [ ] `/health` répond, login fonctionne sur les 3 apps
- [ ] Socket.io connecté (tracking course temps réel)
- [ ] Stripe webhook configuré (`/api/v1/payments/webhook`)
- [ ] `EXPO_PUBLIC_*` pointant vers `https://api.<domain>`
- [ ] Builds EAS production soumis aux stores
- [ ] Sauvegardes PostgreSQL planifiées (volume `postgres_data`)
