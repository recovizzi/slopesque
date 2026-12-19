# The Slopesque server image (build from the repository's root: docker build -f apps/server/Dockerfile .).
# Multi-stage: the workspace built with pnpm, then only the server and its production dependencies, run as a user
# without privileges. Secrets come from the environment (the machine's .env), never from the image.
FROM node:25-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc* ./
COPY patches ./patches
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
COPY packages/engines/package.json packages/engines/
COPY packages/draw/package.json packages/draw/
COPY packages/book/package.json packages/book/
COPY packages/book-reader/package.json packages/book-reader/
RUN pnpm install --frozen-lockfile --filter @slopesque/server... --ignore-scripts=false
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/server ./apps/server
# the server and every workspace package it depends on, built in order (shared, engines, draw, book…); the deploy
# installs the server's dependencies only: the web's patches (emoji-picker-element) have nothing to patch
RUN pnpm --filter "@slopesque/server..." run build \
 && pnpm --config.allow-unused-patches=true --filter @slopesque/server deploy --prod --legacy /out
# the books' reader as the server reads it (src/books/book-reader.ts): its built files and the fonts beside them, never
# the engine's ESM build nor three.js, which the server does not load (@slopesque/book-reader is a dev dependency)
RUN mkdir /reader && cd packages/book-reader/dist && cp reader.json reader.iife.js reader.css /reader/ \
 && find . -maxdepth 1 -name '*.woff2' -exec cp {} /reader/ \;

FROM node:25-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/server/dist ./dist
COPY --from=build /repo/apps/server/drizzle ./drizzle
# the books host's home book (src/books/home-book.ts: next to dist/)
COPY --from=build /repo/apps/server/home-book ./home-book
# the books' reader, as copied above: the server reads it from BOOKS_READER_DIR
COPY --from=build /reader ./book-reader
ENV BOOKS_READER_DIR=/app/book-reader
RUN printf '#!/bin/sh\nexec node /app/dist/admin.js "$@"\n' > /usr/local/bin/admin && chmod +x /usr/local/bin/admin
USER node
EXPOSE 23100
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s CMD wget -qO- http://127.0.0.1:23100/api/health > /dev/null || exit 1
CMD ["node", "dist/main.js"]
