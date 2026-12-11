FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY index.html vite.config.mjs ./
COPY public ./public
COPY src ./src
ENV GENERATE_SOURCEMAP=false
RUN npm run build
FROM nginx:stable-alpine
ENV NGINX_ENVSUBST_FILTER=^INTERGIL_API_DNS$
COPY --chmod=755 nginx-api.envsh /docker-entrypoint.d/15-intergil-api.envsh
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
