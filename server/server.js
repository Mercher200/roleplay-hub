// server/server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const http = require('http'); 

const { sequelize } = require('./models');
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
app.use('/api/rooms/:id', messagesRouter); // Для /messages и /roll
app.use('/api/characters', charactersRouter);

app.use(notFoundHandler);
app.use(errorHandler);


(async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connected');

    await connectMongo();

    const server = http.createServer(app);

    setupSocket(server);

    server.listen(PORT, () => {
      console.log(`RolePlay Hub server running on http://localhost:${PORT}`);
    });
  } catch (e) {
    console.error('Не удалось запустить сервер:', e.message);
    process.exit(1);
  }
})();