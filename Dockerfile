FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
RUN mkdir -p /app/uploads && chown node:node /app/uploads
ENV NODE_ENV=production
EXPOSE 8000
USER node
CMD ["node", "server/index.js"]

FROM base AS test
USER root
ENV NODE_ENV=test
RUN npm ci
COPY tests ./tests
RUN chown -R node:node /app/tests
USER node
CMD ["npm", "test"]

FROM base AS runtime
