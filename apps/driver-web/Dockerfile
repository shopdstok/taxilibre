# Build context MUST be the repository root:
#   docker build -f apps/driver-web/Dockerfile .

FROM node:20-alpine AS build
WORKDIR /app

# All workspace manifests are required so npm can resolve the workspace tree
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY apps/passenger-web/package.json apps/passenger-web/
COPY apps/driver-web/package.json apps/driver-web/
COPY apps/admin-dashboard/package.json apps/admin-dashboard/
COPY apps/mobile/package.json apps/mobile/

# Install only this app's workspace dependencies (devDeps included for the build)
RUN npm install --no-audit --no-fund --workspace=driver-web

COPY shared ./shared
COPY apps/driver-web ./apps/driver-web

# Baked into the bundle at build time (import.meta.env.VITE_*)
# NOTE: driver-web expects the API base URL *including* /api/v1
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL} \
    NODE_ENV=production

RUN npm run build --prefix apps/driver-web

FROM nginx:1.27-alpine
COPY --from=build /app/apps/driver-web/dist /usr/share/nginx/html
COPY apps/driver-web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
