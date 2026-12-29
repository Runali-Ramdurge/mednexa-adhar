# ========================================================
# Adhar Generic Medicine Store Client Production Dockerfile
# Stage 1: Build static bundle with Vite
# Stage 2: Serve optimized assets & reverse proxy with Nginx
# Compatible with Railway (dynamic PORT + private networking)
# and local Docker Compose.
# ========================================================

# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci

COPY . ./

RUN npm run build

# Stage 2: Nginx Web Server & Reverse Proxy
FROM nginx:alpine

# Remove default nginx html and default site config
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf

# Copy built assets from builder stage
COPY --from=builder /usr/src/app/dist /usr/share/nginx/html

# Copy Nginx config template and entrypoint (normalize line endings for Windows builds)
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /etc/nginx/templates/default.conf.template /usr/local/bin/docker-entrypoint.sh \
  && chmod +x /usr/local/bin/docker-entrypoint.sh

# Default runtime configuration (overridden by Railway or docker-compose)
ENV PORT=80
ENV BACKEND_URL=http://server:5000

EXPOSE 80

# Entrypoint renders nginx config from template, validates it, and starts Nginx
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
