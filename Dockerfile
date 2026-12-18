# Production single-origin container for AWS (App Runner / ECS / Elastic Beanstalk / EC2)
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies for all workspaces
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --include=dev

# Copy source and build server + client
COPY shared shared
COPY server server
COPY client client

RUN npm run prisma:generate -w server && npm run build

FROM node:22-alpine AS runner

WORKDIR /app

# Prisma query engine on Alpine requires OpenSSL
RUN apk add --no-cache openssl

ENV NODE_ENV=production \
    PORT=8080 \
    SERVE_CLIENT=true \
    CLIENT_DIST_PATH=/app/client/dist \
    DATABASE_URL=file:/var/data/edmo.db \
    COOKIE_SECURE=true \
    COOKIE_SAME_SITE=lax \
    SESSION_TTL_DAYS=7 \
    GENERATION_PROVIDER=template \
    LLM_FALLBACK_TO_TEMPLATE=true

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /var/data

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1

CMD ["sh", "-c", "npm run db:deploy -w server && npm run db:seed -w server && node server/dist/index.js"]

