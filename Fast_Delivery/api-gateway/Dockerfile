FROM node:20-slim

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY api-gateway/package*.json ./
RUN npm install

COPY api-gateway/ ./
COPY proto/ /usr/src/proto/

CMD ["node", "index.js"]