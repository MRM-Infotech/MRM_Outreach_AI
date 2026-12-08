FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json turbo.json ./
COPY packages/ ./packages/
COPY apps/api/ ./apps/api/
RUN npm ci
RUN npm run db:generate
RUN npx turbo build --filter=api

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder --chown=appuser:appgroup /app/package*.json ./
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/packages/database/prisma ./packages/database/prisma
COPY --from=builder --chown=appuser:appgroup /app/apps/api/dist ./dist
USER appuser
EXPOSE 3001
CMD ["node", "dist/main.js"]
