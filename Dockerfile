# syntax=docker/dockerfile:1
###############################################################################
# AgroPulse — multi-stage production image (Next.js 15 standalone output)
#
# Stage "deps"   — reproducible pnpm install from pnpm-lock.yaml
# Stage "build"  — Next.js production build (standalone output)
# Stage "runner" — minimal non-root runtime image (no dev dependencies,
#                  no secrets, port 4070)
###############################################################################

FROM node:22-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1 \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
# Reproducible pnpm via corepack (version pinned in package.json "packageManager")
RUN corepack enable

# ---- Dependencies -----------------------------------------------------------
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

# ---- Build ------------------------------------------------------------------
FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* values are inlined into the client bundle at build time.
ARG NEXT_PUBLIC_APP_NAME=AgroPulse
ARG NEXT_PUBLIC_APP_URL=http://localhost:4070
ARG NEXT_PUBLIC_DEFAULT_CURRENCY=DZD
ARG NEXT_PUBLIC_DEFAULT_WEIGHT_UNIT=quintal
ENV NEXT_PUBLIC_APP_NAME=${NEXT_PUBLIC_APP_NAME} \
    NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    NEXT_PUBLIC_DEFAULT_CURRENCY=${NEXT_PUBLIC_DEFAULT_CURRENCY} \
    NEXT_PUBLIC_DEFAULT_WEIGHT_UNIT=${NEXT_PUBLIC_DEFAULT_WEIGHT_UNIT}

RUN pnpm build

# ---- Runtime ----------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4070 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

# Non-root application user
RUN addgroup -S nodejs -g 1001 && adduser -S nextjs -u 1001

# Standalone output contains server.js + pruned node_modules.
# Static assets and public files must be copied alongside it.
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public

# Writable storage for chat/receipt attachments (data/attachments) and user
# uploads. Both are backed by persistent Docker volumes in production; the
# directories are created with the runtime user's ownership so the first
# volume mount inherits the correct permissions.
RUN mkdir -p /app/data/attachments /app/public/uploads \
    && chown -R nextjs:nodejs /app/data /app/public/uploads

USER nextjs
EXPOSE 4070

# Node runs as PID 1 here and forwards SIGTERM for graceful shutdown;
# compose also sets `init: true` for correct signal handling.
CMD ["node", "server.js"]