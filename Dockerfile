# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build

ENV COREPACK_HOME=/usr/local/share/.cache/node/corepack \
    DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public
WORKDIR /app

RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

COPY . .
RUN pnpm install --frozen-lockfile \
    && pnpm prisma:generate \
    && pnpm api:build \
    && pnpm web:build \
    && pnpm runtime:build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production \
    COREPACK_HOME=/usr/local/share/.cache/node/corepack \
    API_HOST=0.0.0.0 \
    API_PORT=3000 \
    WEB_HOST=0.0.0.0 \
    WEB_PORT=4173

RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /app
COPY --from=build --chown=node:node /app /app

USER node
EXPOSE 3000 4173
CMD ["pnpm", "api:start"]
