# =====================================================
# DOCKERFILE - Products Microservice
# Multi-stage build for optimized production image
# =====================================================

# Stage 1: Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --omit=dev

# Stage 2: Production stage
FROM node:18-alpine

# Add labels
LABEL maintainer="Cloud Native Mini-Project"
LABEL version="1.0.0"
LABEL description="Products Microservice for Cloud Native Application"

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

WORKDIR /app

# Copy dependencies from builder stage
COPY --from=builder /app/node_modules ./node_modules

# Copy application files
COPY --chown=nodejs:nodejs . .

# Set environment variables
ENV NODE_ENV=production
ENV PRODUCTS_SERVICE_PORT=3002

# Expose port
EXPOSE 3002

# Switch to non-root user
USER nodejs

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3002/health || exit 1

# Start the application
CMD ["node", "app.js"]
