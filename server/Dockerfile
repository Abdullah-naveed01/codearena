# CodeArena server (Express + Socket.io) for Render's Docker runtime.
# Node LTS on Debian slim, plus python3 and g++ so JUDGE_MODE=local can run JavaScript, Python and C++.
FROM node:26-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 g++ \
    && rm -rf /var/lib/apt/lists/*

# Low-privilege account for players' programs (JUDGE_SANDBOX_USER=runner). No home, no shell, no groups.
# The local judge uses its uid 10000 and the next 7 (10001-10007), one per run at the same time,
# so keep that range free.
RUN useradd --system --uid 10000 --user-group --no-create-home --home-dir /nonexistent \
        --shell /usr/sbin/nologin runner

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies first (cached while package*.json do not change)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# App source
COPY . .

# App files: owned by root, read-only for the "node" group, nothing for anyone else (so not for "runner").
RUN chown -R root:node /app && chmod -R u=rwX,g=rX,o= /app

# Render sets PORT (default 10000); the server reads process.env.PORT
EXPOSE 10000

# The container starts as root: docker/start.js drops to the non-root "node" user unless
# JUDGE_SANDBOX_USER is set (then it stays root, which is needed to start programs as "runner").
# After that it starts the server like "npm start" (src/index.js).
CMD ["node", "docker/start.js"]
