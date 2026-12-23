FROM node:22-alpine
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
ENV PORT=8090 DATA_DIR=/data TRUST_PROXY=1
VOLUME /data
EXPOSE 8090
CMD ["node", "server/server.js"]
