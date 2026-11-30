FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
ENV NODE_ENV=production
LABEL org.opencontainers.image.description="e2e-cred-app (UC 06.13)"
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
