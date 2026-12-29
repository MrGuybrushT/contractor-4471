FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# Il server è un file solo: nell'immagine finale non serve npm install.
FROM node:24-alpine
ENV NODE_ENV=production DATA_DIR=/dati
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY LICENSE LICENSE-ASSETS ASSETS.md ./
RUN mkdir /dati && chown node:node /dati
USER node
VOLUME /dati
EXPOSE 8080 8443
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/api/stato || exit 1
CMD ["node", "dist/server/main.js"]
