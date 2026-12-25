# Build context is the frontend/ workspace root (needs shared/, angular.json, etc.), so this
# is invoked as: docker build -f projects/customer-app/Dockerfile .

FROM node:22-alpine AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

ARG API_URL
ARG APP_DOMAIN
RUN sed -i "s|__API_URL__|${API_URL}|g; s|__SITE_URL__|https://${APP_DOMAIN}|g" projects/customer-app/src/environments/environment.ts
# The SSR server's SSRF host guard only allows "localhost" (see angular.json). Caddy forwards the
# real Host header, so the public domain (and www) must be added or every request is refused.
RUN node -e "const f='angular.json',j=JSON.parse(require('fs').readFileSync(f,'utf8'));const o=j.projects['customer-app'].architect.build.options;o.security=o.security||{};o.security.allowedHosts=['localhost','${APP_DOMAIN}','www.${APP_DOMAIN}'];require('fs').writeFileSync(f,JSON.stringify(j,null,2));console.log('allowedHosts',o.security.allowedHosts)"
RUN npx ng build customer-app --configuration production

FROM node:22-alpine AS runtime
WORKDIR /app
COPY --from=build /workspace/dist/customer-app/browser ./browser
COPY --from=build /workspace/dist/customer-app/server ./server
ENV PORT=4000
EXPOSE 4000
CMD ["node", "server/server.mjs"]
