FROM node:22-slim
# ffprobe/ffmpeg verify duration and make thumbnails for every uploaded clip.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
# Clips Plus: 7-Zip unpacks zip/7z/rar/tar/gz archives on import (clips-plus/extract.js).
# The official build is used because Debian's 7zip package ships without the RAR decoder; apt 7zip is the fallback.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
 && (curl -fsSL https://www.7-zip.org/a/7z2602-linux-x64.tar.xz -o /tmp/7z.txz && tar -xJf /tmp/7z.txz -C /tmp 7zz && install -m 0755 /tmp/7zz /usr/local/bin/7zz \
     || apt-get install -y --no-install-recommends 7zip) \
 && rm -rf /tmp/7z.txz /tmp/7zz /var/lib/apt/lists/*
RUN npm install -g pnpm@10
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter "@workspace/api-server..." --filter "@workspace/gdna-arena..."
RUN pnpm --filter @workspace/api-server build
# Stamped into the page so anyone can check which commit a device is running.
ARG RAILWAY_GIT_COMMIT_SHA
RUN NODE_ENV=production BASE_PATH=/ pnpm --filter @workspace/gdna-arena build
ENV NODE_ENV=production
ENV WEB_DIST_DIR=/app/artifacts/gdna-arena/dist/public
EXPOSE 8080
# CORS for direct uploads is applied on every deploy; a failure is logged but never stops the server.
CMD ["sh", "-c", "pnpm --filter @workspace/api-server cors:configure || echo \"CORS auto-config skipped\"; exec pnpm --filter @workspace/api-server start"]
