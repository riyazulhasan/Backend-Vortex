FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY tsconfig.json ./tsconfig.json
COPY src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN npm i express pino pino-http ws zod ajv uuid axios
COPY --from=build /app/dist ./dist
EXPOSE 8090
CMD ["node","dist/index.js"]
