# syntax=docker/dockerfile:1

# ---------- 1) Build de Angular ----------
FROM node:24-alpine AS build
WORKDIR /app

# Dependencias primero: esta capa se cachea mientras package*.json no cambie.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Los valores de src/environments/environment.ts (API, WhatsApp, Spotify Client ID) quedan fijados en el build.
RUN npm run build -- --configuration production

# ---------- 2) Servidor estatico ----------
FROM nginx:1.27-alpine AS runtime

# Sin sorpresas de la imagen base: reemplazamos su configuracion por defecto.
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/musicshop.conf
RUN mkdir -p /etc/nginx/snippets
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist/musicShop/browser /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
