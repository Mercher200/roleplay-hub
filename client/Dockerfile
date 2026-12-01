# client/Dockerfile

# --- ЭТАП 1: Сборка ---
FROM node:20-alpine AS builder
WORKDIR /app

# Копируем зависимости и ставим их
COPY package*.json ./
RUN npm install

# Копируем код и собираем проект
COPY . .
RUN npm run build

# --- ЭТАП 2: Раздача через Nginx ---
FROM nginx:alpine

# Копируем собранные файлы из первого этапа в папку Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Копируем кастомный конфиг Nginx (создадим ниже)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]