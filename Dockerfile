# ==============================================================================
# Grace Seeds School Management & CBC Platform - Unified Full-Stack Dockerfile
# Optimized for Production Container Runtimes (Render, Fly, AWS ECS, Docker Compose)
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build the React / Vite Frontend
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app/Frontend/smartshule

# Limit V8 heap memory to avoid OOM in container build environments
ENV NODE_OPTIONS="--max-old-space-size=1536"

# Configure npm network resilience to prevent ECONNRESET and transient network drops
RUN npm config set fetch-retries 3 && \
    npm config set fetch-retry-mintimeout 10000 && \
    npm config set fetch-retry-maxtimeout 60000 && \
    npm config set fetch-timeout 60000 && \
    npm config set maxsockets 15

# Copy frontend dependency manifests
COPY Frontend/smartshule/package*.json ./

# Install all frontend dependencies
RUN npm ci --no-audit --no-fund

# Copy frontend source code and configuration
COPY Frontend/smartshule/ ./

# Relative API base URL ensures all browser requests target the unified container
ENV VITE_API_URL=/api/v1

# Build production assets (outputs to /app/Frontend/smartshule/dist)
RUN npm run build


# ------------------------------------------------------------------------------
# Stage 2: Build the Node.js / TypeScript Backend
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS backend-builder
WORKDIR /app

# Limit V8 heap memory to avoid OOM in container build environments
ENV NODE_OPTIONS="--max-old-space-size=1536"

# Sequence dependency: ensure frontend-builder completes before backend build starts
# This avoids memory contention between concurrent npm ci operations
COPY --from=frontend-builder /app/Frontend/smartshule/dist ./Frontend/smartshule/dist

# Configure npm network resilience to prevent ECONNRESET and transient network drops
RUN npm config set fetch-retries 3 && \
    npm config set fetch-retry-mintimeout 10000 && \
    npm config set fetch-retry-maxtimeout 60000 && \
    npm config set fetch-timeout 60000 && \
    npm config set maxsockets 15

# Copy root backend dependency manifests
COPY package*.json ./

# Install backend dependencies (including devDependencies required for tsc)
RUN npm ci --ignore-scripts --no-audit --no-fund

# Copy backend TypeScript source code and configuration
COPY tsconfig.json ./
COPY src/ ./src/
COPY scripts/ ./scripts/

# Compile TypeScript into JavaScript (outputs to /app/dist)
RUN npm run build

# Prune development dependencies in-place to leave clean production node_modules
# Eliminates redundant secondary network downloads in the runner stage
RUN npm prune --omit=dev --ignore-scripts


# ------------------------------------------------------------------------------
# Stage 3: Production Runner Image
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner
WORKDIR /app

# Default production environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_TYPE=postgres

# Install runtime dependencies, including Poppler and English Tesseract for temporary scanned-PDF OCR.
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl openssl ca-certificates poppler-utils tesseract-ocr tesseract-ocr-eng && \
    install -d /usr/share/postgresql-common/pgdg && \
    curl --fail --silent --show-error https://www.postgresql.org/media/keys/ACCC4CF8.asc -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc && \
    echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list && \
    apt-get update && \
    apt-get install -y --no-install-recommends postgresql-client-19 && \
    rm -rf /var/lib/apt/lists/*

# Copy backend dependency manifests
COPY package*.json ./

# Copy production node_modules from backend-builder (zero network download, immune to ECONNRESET)
COPY --from=backend-builder /app/node_modules ./node_modules

# Copy compiled backend from backend-builder
COPY --from=backend-builder /app/dist ./dist

# Copy built frontend assets into the Frontend folder structure
# Express automatically serves this from /app/Frontend/smartshule/dist
COPY --from=backend-builder /app/Frontend/smartshule/dist ./Frontend/smartshule/dist

# Copy SQL migrations required by the production bootstrap into the runtime image
COPY database/ ./database/
COPY cbc_curriculum.json ./

# Copy startup script
COPY scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Create persistent storage directories for uploads and WhatsApp session tokens
# and assign ownership of /app/data to the non-root 'node' user
RUN mkdir -p /app/data/uploads /app/data/whatsapp_session && \
    chown -R node:node /app/data /app/database

# Expose default application port (Render maps this dynamically via $PORT)
EXPOSE 3000

# Container health check against /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:${PORT:-3000}/health || exit 1

# Enforce non-root execution
USER node

# Start container using entrypoint script
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
