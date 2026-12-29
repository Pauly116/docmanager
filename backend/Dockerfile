# Contexto de build: raiz del repo (necesita ./database para migraciones).
FROM node:22-alpine AS build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Imagen para pruebas de integracion: docker compose --profile test run --rm backend-test
FROM build AS test
COPY database /app/database
CMD ["npm", "test"]

FROM node:22-alpine AS runtime
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/backend/dist ./dist
COPY database /app/database
RUN mkdir -p /data/documents && chown -R node:node /data /app
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
