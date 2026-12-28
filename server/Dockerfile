FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server/live.mjs ./server/live.mjs
COPY server/excel.mjs ./server/excel.mjs
COPY src/assessmentLogic.js ./src/assessmentLogic.js
COPY src/data/*Bank.json ./src/data/
COPY src/data/games.json ./src/data/games.json
COPY src/data/videoCatalog.json ./src/data/videoCatalog.json
ENV PORT=8080 LIVE_DATA_FILE=/data/rooms.json SOLO_DATA_FILE=/data/solo.sqlite
EXPOSE 8080
CMD ["node", "server/live.mjs"]
