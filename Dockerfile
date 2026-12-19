FROM node:22-slim

ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

WORKDIR /app
COPY . .

# Зависимости, затем сборка фронтенда (Vite) и API (esbuild)
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @workspace/neighbor-helper run build \
 && pnpm --filter @workspace/api-server run build

ENV NODE_ENV=production
EXPOSE 8080

# При старте: применить схему БД (drizzle-kit push), затем запустить сервер.
# Сервер раздаёт и API (/api), и собранный фронтенд.
CMD ["sh", "-c", "pnpm --filter @workspace/db run push && node --enable-source-maps artifacts/api-server/dist/index.mjs"]
