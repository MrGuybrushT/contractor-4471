FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM caddy:2-alpine
# La copia perde il permesso speciale per le porte sotto 1024: qui non serve, e senza privilegi impedirebbe l'avvio.
RUN cp /usr/bin/caddy /tmp/caddy && mv /tmp/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
COPY LICENSE LICENSE-ASSETS ASSETS.md /srv/licenze/
EXPOSE 8080 8443
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
