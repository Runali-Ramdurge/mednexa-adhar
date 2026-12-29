# ========================================================
# Adhar Generic Medicine Store Backend Production Dockerfile
# Compatible with Railway (dynamic PORT + persistent volume)
# and local Docker Compose.
# ========================================================

FROM node:20-alpine AS base

# dumb-init for proper PID 1 signal forwarding; su-exec to drop privileges
# after fixing ownership on mounted persistent volumes.
RUN apk add --no-cache dumb-init su-exec

WORKDIR /usr/src/app

# Set node environment
ENV NODE_ENV=production
ENV UPLOAD_DIR=/usr/src/app/uploads

# Copy package manifests
COPY package*.json ./

# Install only production dependencies cleanly
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

# Copy entrypoint script (normalize line endings in case built from Windows)
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
  && chmod +x /usr/local/bin/docker-entrypoint.sh

# Create upload subdirectories and assign ownership to node user
RUN mkdir -p /usr/src/app/uploads/prescriptions /usr/src/app/uploads/catalog \
  && chown -R node:node /usr/src/app

# Expose default backend API port (Railway overrides via PORT env var)
EXPOSE 5000

# Health check (respects runtime PORT env var)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "const p=process.env.PORT||5000;const r=require('http').get('http://127.0.0.1:'+p+'/health',res=>{process.exit(res.statusCode===200?0:1)});r.on('error',()=>process.exit(1));"

# Ensure signal forwarding and drop from root to 'node' in entrypoint
ENTRYPOINT ["/usr/bin/dumb-init", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
