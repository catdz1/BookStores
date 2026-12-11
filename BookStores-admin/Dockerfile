FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_BASE_URL=http://localhost:4000/api/v1
ARG VITE_APP_ROLE=admin
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_ROLE=$VITE_APP_ROLE
RUN npm run build

FROM nginx:alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
