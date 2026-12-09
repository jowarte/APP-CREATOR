FROM node:20-alpine

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=3040
ENV DATA_DIR=/app/storage

# Install dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Copy application code
COPY . .

# Create volume directories if not exist
RUN mkdir -p /app/storage /app/data /app/public/uploads/videos /app/public/uploads/images

VOLUME ["/app/storage", "/app/public/uploads"]

EXPOSE 3040

CMD ["node", "server.js"]
