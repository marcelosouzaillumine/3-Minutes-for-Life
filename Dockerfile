# 3 Minutes for Life web image for Railway: the built app and its share page, served by server.mjs.
FROM node:22-bookworm-slim AS build
RUN npm install -g pnpm@10
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Same install command as Vercel used (vercel.json).
RUN pnpm install --no-frozen-lockfile
COPY . .
# Public values written into the bundle at build time (Railway service variables passed in as build arguments).
ARG VITE_ILLUMINE_URL
ARG VITE_TENANT_SLUG
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_SENTRY_DSN
ARG RAILWAY_GIT_COMMIT_SHA
ENV GITHUB_SHA=$RAILWAY_GIT_COMMIT_SHA
RUN pnpm run build
RUN npx --yes esbuild@0.25.10 api/share.ts --bundle --platform=node --format=esm --outfile=/out/share.mjs

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /srv
RUN npm init -y >/dev/null && npm install --no-audit --no-fund serve-handler@6.1.6
COPY server.mjs ./
COPY --from=build /out/share.mjs ./
COPY --from=build /app/dist ./dist
CMD ["node", "server.mjs"]
