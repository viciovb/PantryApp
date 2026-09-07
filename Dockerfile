# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency specifications
COPY package*.json tsconfig*.json vite.config.ts tailwind.config.js postcss.config.js ./

# Install dependencies
RUN npm ci

# Copy full source
COPY src ./src

# Build server and client
RUN npm run build

# Production runtime stage
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/app/data/pantry.db

# Copy package files and install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled backend and frontend
COPY --from=builder /app/dist ./dist

# Create persistent data volume directory and ensure node user has ownership
RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 3000

VOLUME ["/app/data"]

CMD ["node", "--experimental-sqlite", "dist/server/index.js"]
