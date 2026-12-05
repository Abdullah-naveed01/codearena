# CodeArena server (Express + Socket.io) for Render's Docker runtime.
# Node LTS on Debian slim, plus python3 and g++ so JUDGE_MODE=local can run JavaScript, Python and C++.
FROM node:26-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 g++ \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies first (cached while package*.json do not change)
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# App source
COPY --chown=node:node . .

# Run as the image's built-in non-root user
USER node

# Render sets PORT (default 10000); the server reads process.env.PORT
EXPOSE 10000

# Same as "npm start"
CMD ["node", "src/index.js"]
