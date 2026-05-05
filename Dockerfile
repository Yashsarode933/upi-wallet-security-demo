# ─────────────────────────────────────────────
# UPI Security Demo — Dockerfile
# Supports running either vulnerable or secure server
# ─────────────────────────────────────────────

FROM node:18-alpine

WORKDIR /app

# Copy dependency files
COPY package.json ./

# Install dependencies
RUN npm install

# Copy all source files
COPY . .

# Expose both ports
EXPOSE 3000 4000

# Default: run secure server
# Override with: docker run ... node server-vuln.js
CMD ["node", "server-secure.js"]