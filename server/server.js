// server/server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const http = require('http');
const { archiveGame } = require('./src/utils/archiveGame');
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
app.set('trust proxy', 1);

// ================= MIDDLEWARE =================
const allowedOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_ORIGIN ||
  'http://localhost,http://127.0.0.1,http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Запросы без Origin (например, curl и внутренние health-check) разрешены.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`CORS: origin ${origin} не разрешён`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(express.json());

// Логгер запросов
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// ================= МАРШРУТЫ =================
app.get('/', (req, res) => res.status(200).json({ name: 'RolePlay Hub API', status: 'ok' }));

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
            const expiredRooms = await Room.findAll({
              where: { expiresAt: { [Op.lt]: new Date() } }
            });

            for (const room of expiredRooms) {
              await archiveGame(room.id);
            }
            
            if (expiredRooms.length > 0) {
              console.log(`[CRON] В архив перенесено комнат: ${expiredRooms.length}`);
            }
          } catch (err) {
            console.error('[CRON] Ошибка архивации комнат:', err);
          }
        }, 60000);


    // 4. Создаем HTTP-сервер и Socket.IO
    const server = http.createServer(app);
    setupSocket(server);

    // 5. Запускаем сервер
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`RolePlay Hub server running on http://localhost:${PORT}`);
    });
  } catch (e) {
    console.error('Не удалось запустить сервер:', e.message);
    process.exit(1);
  }
})();