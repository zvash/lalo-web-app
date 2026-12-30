FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY index.html tsconfig*.json vite.config.ts ./
COPY public public
COPY src src
COPY config config
COPY scripts/build-nginx.mjs scripts/
RUN npm run build && node scripts/build-nginx.mjs

FROM nginxinc/nginx-unprivileged:1.28.2-alpine
COPY --from=build /app/dist/ /srv/web/
COPY --from=build /app/nginx.template /app/config.json.template /opt/web/
COPY scripts/start-web.js /opt/web/
USER 101
EXPOSE 8080
CMD ["sh", "-ec", "njs /opt/web/start-web.js && exec nginx -g 'daemon off;'"]
