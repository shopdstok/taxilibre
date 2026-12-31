# Build context MUST be the repository root:
#   docker build -f apps/admin-dashboard/Dockerfile .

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
RUN npm install --no-audit --no-fund --workspace=admin-dashboard

COPY shared ./shared
COPY apps/admin-dashboard ./apps/admin-dashboard

# Baked into the bundle at build time (import.meta.env.VITE_*)
# NOTE: admin-dashboard endpoints already include /api/v1, so the base URL
# must NOT include the /api/v1 suffix
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    NODE_ENV=production

RUN npm run build --prefix apps/admin-dashboard

FROM nginx:1.27-alpine
COPY --from=build /app/apps/admin-dashboard/dist /usr/share/nginx/html
COPY apps/admin-dashboard/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
