FROM node:20-slim

# Installation des outils nécessaires pour compiler SQLite si besoin
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm install

COPY . .

# La commande de démarrage
CMD ["node", "index.js"]