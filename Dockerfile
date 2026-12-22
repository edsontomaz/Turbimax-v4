# Dependencies
FROM _NODE_DOCKER_IMAGE_ AS deps

ARG NEXUS_USERNAME
ARG NEXUS_PASSWORD

WORKDIR /app

RUN npm config set registry https://nexus3.weg.net/repository/npm-group/; \
    npm config set //nexus3.weg.net/repository/npm-group/:_auth $(echo -n "$NEXUS_USERNAME:$NEXUS_PASSWORD" | openssl base64);

COPY package.json .
COPY package-lock.json .

RUN npm ci

# Builder
FROM deps AS builder

WORKDIR /app

ENV NODE_ENV=production

COPY . .
COPY --from=deps /app/node_modules ./node_modules

RUN npx next telemetry disable
RUN npx next build

# Production
FROM _NODE_DOCKER_IMAGE_ AS production

WORKDIR /app

ENV NODE_ENV=production

RUN groupadd --system --gid 1001 nodejs \
    && useradd  --system --uid 1001 --gid nodejs nextjs

RUN mkdir .next
RUN chown nextjs:nodejs .next

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000

ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]