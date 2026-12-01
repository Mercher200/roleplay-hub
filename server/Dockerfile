# server/Dockerfile
FROM node:20-alpine

# Создаем рабочую директорию
WORKDIR /app

# Копируем только файлы с зависимостями, чтобы использовать кэш Docker
COPY package*.json ./

# Устанавливаем ВСЕ зависимости (включая dev, так как нужен sequelize-cli для миграций)
RUN npm install

# Копируем весь исходный код
COPY . .

# Открываем порт
EXPOSE 3000

# Запускаем сервер
CMD ["node", "server.js"]