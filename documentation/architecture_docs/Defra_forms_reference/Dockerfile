# Stage 1: Build
FROM node:22-alpine AS builder

# Set the working directory
WORKDIR /usr/src/app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install all dependencies (including devDependencies)
RUN npm install

# Copy application source
COPY . .

# Build the project (includes tsc and sass)
RUN npm run build

# Stage 2: Production
FROM node:22-alpine

# Set the working directory
WORKDIR /usr/src/app

# Set environment variables
ARG BASE_URL
ENV BASE_URL=$BASE_URL
ENV NODE_ENV=production
ENV PORT=3000

# Copy package.json and package-lock.json for production install
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy built assets and required runtime files from the builder stage
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/public ./public
COPY --from=builder /usr/src/app/forms ./forms
COPY --from=builder /usr/src/app/templates ./templates
COPY --from=builder /usr/src/app/node_modules/govuk-frontend/dist/govuk/assets ./node_modules/govuk-frontend/dist/govuk/assets

# Expose the port the app runs on
EXPOSE 3000

# Run the app
CMD [ "node", "dist/index.js" ]
