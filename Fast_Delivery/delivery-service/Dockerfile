FROM node:24-alpine AS base
WORKDIR /usr/src/app

# Dépendances de production (les outils de compilation restent dans ce stage)
FROM base AS deps
RUN apk add --no-cache python3 make g++
COPY delivery-service/package*.json ./
RUN npm install --omit=dev

# Image de test (jest), jamais publiée
FROM deps AS test
RUN npm install
COPY delivery-service/ ./
COPY common/ /usr/src/common/
COPY proto/ /usr/src/proto/
CMD ["npm", "test"]

# Image finale : sans npm ni compilateur, utilisateur non-root
FROM base AS runtime
ENV NODE_ENV=production
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* \
 && mkdir data && chown node:node data
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY delivery-service/ ./
COPY common/ /usr/src/common/
COPY proto/ /usr/src/proto/
USER node
EXPOSE 50052 9100
CMD ["node", "index.js"]
