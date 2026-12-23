FROM node:22-alpine
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir /data && chown node /data
COPY server ./server
COPY public/js ./public/js
ENV PORT=8090 DATA_DIR=/data TRUST_PROXY=1 ONLINE_ONLY=1
USER node
VOLUME /data
EXPOSE 8090
CMD ["node", "server/server.js"]
