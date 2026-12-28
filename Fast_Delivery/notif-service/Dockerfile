FROM node:20-slim

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY notif-service/package*.json ./
RUN npm install

COPY notif-service/ ./
COPY proto/ /usr/src/proto/

CMD ["node", "index.js"]