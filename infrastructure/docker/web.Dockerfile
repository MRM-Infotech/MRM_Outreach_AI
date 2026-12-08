FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json turbo.json ./
COPY packages/ ./packages/
COPY apps/web/ ./apps/web/
RUN npm ci
RUN npx turbo build --filter=web

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder --chown=appuser:appgroup /app/apps/web/public ./public
COPY --from=builder --chown=appuser:appgroup /app/apps/web/.next ./.next
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/apps/web/package.json ./package.json
USER appuser
EXPOSE 3000
CMD ["npm", "start"]
