FROM node:22-slim
# bsdtar (libarchive) extracts 7z and RAR for QAISYPRO
RUN apt-get update && apt-get install -y --no-install-recommends libarchive-tools && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@10
WORKDIR /app
COPY . .
RUN pnpm install --no-frozen-lockfile --filter "@workspace/api-server..." --filter "@workspace/gdna-arena..."
RUN pnpm --filter @workspace/api-server build
RUN NODE_ENV=production BASE_PATH=/ pnpm --filter @workspace/gdna-arena build
ENV NODE_ENV=production
ENV WEB_DIST_DIR=/app/artifacts/gdna-arena/dist/public
EXPOSE 8080
CMD ["pnpm", "--filter", "@workspace/api-server", "start"]
