FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ENV NG_CLI_ANALYTICS=false NG_BUILD_MAX_WORKERS=1
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/fast-delivery-frontend/browser /usr/share/nginx/html
EXPOSE 8080
