FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
FROM node:24-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json task5.js ./
COPY src ./src
ENV HOST=0.0.0.0
USER node
EXPOSE 3000
CMD ["node","task5.js"]
