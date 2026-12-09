# Etapa de construcción
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Etapa de producción
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3000

# Aplica migraciones pendientes antes de arrancar; si fallan, el contenedor no levanta.
CMD ["sh", "-c", "node dist/migrate.js && exec node dist/index.js"]
