// server/server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const Message = require('./src/models/mongo/Message');
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Op } = require('sequelize'); // Для Cron

const { sequelize, Room } = require('./models'); // Добавили Room
const { connectMongo } = require('./src/mongo');
const { setupSocket } = require('./src/socket');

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
app.use('/api/rooms/:id', messagesRouter); 
app.use('/api/characters', charactersRouter);

// ================= ОБРАБОТКА ОШИБОК =================
app.use(notFoundHandler);
app.use(errorHandler);

// ================= ЗАПУСК =================
(async () => {
  try {
    // 1. Подключаем PostgreSQL
    await sequelize.authenticate();
    console.log('PostgreSQL connected');

    // 2. Подключаем MongoDB
    await connectMongo();

    // 3. Фоновая очистка просроченных комнат (Cron)
        // Фоновая очистка просроченных комнат каждую минуту
    setInterval(async () => {
      try {
        // 1. Находим все просроченные комнаты
        const expiredRooms = await Room.findAll({
          where: { expiresAt: { [Op.lt]: new Date() } }
        });

        if (expiredRooms.length > 0) {
          const expiredIds = expiredRooms.map(r => r.id);

          // 2. Удаляем все сообщения из MongoDB для этих комнат
          const mongoResult = await Message.deleteMany({ roomId: { $in: expiredIds } });

          // 3. Удаляем сами комнаты из PostgreSQL (персонажи и участники удалятся каскадно)
          await Room.destroy({
            where: { id: { $in: expiredIds } }
          });

          console.log(`[CRON] Удалено комнат: ${expiredRooms.length}. Сообщений в чатах: ${mongoResult.deletedCount}`);
        }
      } catch (err) {
        console.error('[CRON] Ошибка удаления комнат:', err);
      }
    }, 60000); // Проверка каждую минуту

    // 4. Создаем HTTP-сервер и Socket.IO
    const server = http.createServer(app);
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