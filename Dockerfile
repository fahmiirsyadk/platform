# Tiga aplikasi dari satu berkas, dipilih lewat `target`: api, web, cms, dan devour. Dipakai docker-compose.yml.

FROM node:24.22.0-alpine AS manifests
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/cms/package.json apps/cms/
COPY packages/api-contract/package.json packages/api-contract/
COPY packages/art/package.json packages/art/
COPY packages/catalog/package.json packages/catalog/
COPY packages/domain/package.json packages/domain/
COPY packages/ui/package.json packages/ui/

FROM manifests AS source
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages packages
# Alamat API ditanam ke dalam build, karena Next menghitung `rewrites` saat itu.
ENV API_URL=http://api:4000 WEB_URL=http://web:3000 NEXT_OUTPUT=standalone

FROM source AS web-build
COPY apps/web apps/web
RUN npm run build -w @rent/web

FROM source AS cms-build
COPY apps/cms apps/cms
RUN npm run build -w @rent/cms

FROM node:24.22.0-alpine AS next
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 API_URL=http://api:4000
USER node

FROM next AS web
COPY --chown=node --from=web-build /app/apps/web/.next/standalone ./
COPY --chown=node --from=web-build /app/apps/web/.next/static apps/web/.next/static
COPY --chown=node --from=web-build /app/apps/web/public apps/web/public
ENV PORT=3000
CMD ["node", "apps/web/server.js"]

FROM next AS cms
COPY --chown=node --from=cms-build /app/apps/cms/.next/standalone ./
COPY --chown=node --from=cms-build /app/apps/cms/.next/static apps/cms/.next/static
ENV PORT=3100
CMD ["node", "apps/cms/server.js"]

# Pemantau: https://github.com/fahmiirsyadk/devour. Satu program jadi, diunduh dari rilisnya dan dicocokkan sidik jarinya.
FROM node:24.22.0-alpine AS devour
ARG TARGETARCH
ARG DEVOUR_VERSION=0.1.2
RUN case "$TARGETARCH" in \
    amd64) file=devour-linux-x86_64 sum=89b158f8e2d16fc7bb6144c30ab63c02c9eb1a6601d7397d56404c4ef506e952 ;; \
    arm64) file=devour-linux-arm64 sum=d54c2aead787bee2297249c7d767f191b16c242550db9b320ba9518e67becf3e ;; \
    *) echo "Devour belum tersedia untuk $TARGETARCH" && exit 1 ;; \
  esac \
  && wget -qO /usr/local/bin/devour "https://github.com/fahmiirsyadk/devour/releases/download/v$DEVOUR_VERSION/$file" \
  && echo "$sum  /usr/local/bin/devour" | sha256sum -c - \
  && chmod 755 /usr/local/bin/devour \
  && install -d -o node -g node /pantau/devour-data
USER node
WORKDIR /pantau
CMD ["sh", "/reroute/mulai.sh"]

# Node 24 menjalankan TypeScript langsung, jadi API tidak perlu dibangun.
FROM manifests AS api
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --workspace @rent/api --no-audit --no-fund
COPY packages/api-contract packages/api-contract
COPY packages/catalog packages/catalog
COPY packages/domain packages/domain
COPY apps/api apps/api
# Node mencari alamat host di jatah utas ini, dan hanya separuhnya. Dengan bawaannya (4), alamat n8n yang sedang mati
# membuat email, database, dan pembayaran ikut menunggu.
ENV NODE_ENV=production API_HOST=0.0.0.0 UV_THREADPOOL_SIZE=32
USER node
CMD ["node", "apps/api/src/main.ts"]
