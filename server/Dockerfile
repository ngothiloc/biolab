FROM node:22-alpine
WORKDIR /app
COPY server/live.mjs ./server/live.mjs
COPY src/data/games.json ./src/data/games.json
ENV PORT=8080 LIVE_DATA_FILE=/data/rooms.json SOLO_DATA_FILE=/data/solo.sqlite
EXPOSE 8080
CMD ["node", "server/live.mjs"]
