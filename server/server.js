// server/server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const http = require('http'); // ← Добавлено для Socket.IO

const { sequelize } = require('./models');
const { connectMongo } = require('./src/mongo');
const { setupSocket } = require('./src/socket'); // ← Импорт логики Socket.IO

// Роутеры
const authRouter = require('./src/routes/auth');
const roomsRouter = require('./src/routes/rooms');
const charactersRouter = require('./src/routes/characters');
const messagesRouter = require('./src/routes/messages');
const { notFoundHandler, errorHandler } = require('./src/middleware/errors');

const app = express();
const PORT = process.env.PORT || 3000;

// ================= MIDDLEWARE =================
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Логгер запросов
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// ================= МАРШРУТЫ =================
app.get('/api/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    const { isMongoReady } = require('./src/mongo');
    res.json({ 
      status: 'ok', 
      db: 'connected', 
      mongo: isMongoReady() ? 'connected' : 'disconnected' 
    });
  } catch (e) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: e.message });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/rooms/:id', messagesRouter); // Для /messages и /roll
app.use('/api/characters', charactersRouter);

// ================= ОБРАБОТКА ОШИБОК =================
// Должно идти строго после всех роутов
app.use(notFoundHandler);
app.use(errorHandler);

// ================= ЗАПУСК =================
(async () => {
  try {
    // 1. Подключаем реляционную БД (PostgreSQL)
    await sequelize.authenticate();
    console.log('PostgreSQL connected');

    // 2. Подключаем документную БД (MongoDB)
    await connectMongo();

    // 3. Создаем HTTP-сервер на базе Express
    const server = http.createServer(app);

    // 4. Инициализируем Socket.IO и передаем ему наш сервер
    setupSocket(server);

    // 5. Запускаем сервер
    server.listen(PORT, () => {
      console.log(`RolePlay Hub server running on http://localhost:${PORT}`);
    });
  } catch (e) {
    console.error('Не удалось запустить сервер:', e.message);
    process.exit(1);
  }
})();