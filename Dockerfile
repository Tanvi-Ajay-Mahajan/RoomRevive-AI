# RoomRevive AI — Vite + React client. The app lives in ./project, so the build
# stage copies that folder and the final stage serves the produced dist bundle.
FROM node:26-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY project/package*.json ./
RUN npm install
COPY project/ ./
RUN npm run build

FROM node:26-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-14" && apk upgrade --no-cache
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
COPY --from=build /app/dist ./dist
COPY project/server.mjs ./server.mjs
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
