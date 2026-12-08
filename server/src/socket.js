// server/src/socket.js
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, RoomParticipant } = require('../models'); // Добавили RoomParticipant
const Message = require('./models/mongo/Message');
const { rollDice } = require('./utils/dice');

let ioInstance = null;

function setupSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => callback(null, true),
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  ioInstance = io;

  // Middleware для проверки JWT токена при подключении
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Требуется авторизация'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(decoded.id, { attributes: ['id', 'username'] });
      if (!user) return next(new Error('Пользователь не найден'));

      socket.user = user; // Сохраняем юзера в объект сокета
      next();
    } catch (err) {
      next(new Error('Недействительный токен'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 WebSocket подключен: ${socket.user.username} (${socket.id})`);

    // Событие: вход в комнату (для WebSocket-комнат, чтобы получать broadcast)
    socket.on('joinRoom', async (roomId) => {
      try {
        const participant = await RoomParticipant.findOne({
          where: { roomId, userId: socket.user.id }
        });
        if (!participant) {
          return socket.emit('error', 'Вы не участник этой комнаты');
        }

        socket.join(`room_${roomId}`);
        socket.roomId = roomId;
      } catch (err) {
        console.error(err);
      }
    });

    // Событие: текстовое сообщение
    socket.on('chatMessage', async ({ roomId, text }) => {
      try {
        if (!text || !text.trim()) return;

        // 🔥 ПРОВЕРКА БЕЗОПАСНОСТИ: Состоит ли пользователь в этой комнате?
        const participant = await RoomParticipant.findOne({
          where: { roomId, userId: socket.user.id }
        });
        if (!participant) {
          return socket.emit('error', 'Ошибка безопасности: Вы не участник этой комнаты!');
        }

        const message = await Message.create({
          roomId,
          userId: socket.user.id,
          username: socket.user.username,
          type: 'chat',
          text: text.trim()
        });

        io.to(`room_${roomId}`).emit('newMessage', message);
      } catch (err) {
        console.error(err);
      }
    });

    // Событие: бросок кубика
    socket.on('rollDice', async ({ roomId, dice }, callback) => {
      try {
        const participant = await RoomParticipant.findOne({ where: { roomId, userId: socket.user.id } });
        if (!participant) return callback({ success: false, error: 'Вы не участник комнаты' });

        const result = rollDice(dice);
        
        // 1. Создаем сообщение, но пока НЕ сохраняем результат в базу (или сохраняем с флагом isRolling)
        const tempMsg = await Message.create({
          roomId,
          userId: socket.user.id,
          username: socket.user.username,
          type: 'roll',
          text: '',
          rollResult: { ...result, isRolling: true } // Добавляем флаг для клиента
        });

        // 2. Рассылаем всем, чтобы началась анимация
        io.to(`room_${roomId}`).emit('newMessage', tempMsg);
        
        // 3. Через 2 секунды (длительность анимации) обновляем сообщение
        setTimeout(async () => {
          tempMsg.rollResult.isRolling = false;
          await tempMsg.save();
          io.to(`room_${roomId}`).emit('messageUpdated', tempMsg); // Новое событие
        }, 2000);

        if (callback) callback({ success: true });
      } catch (err) {
        if (callback) callback({ success: false, error: err.message });
      }
    });

    // Событие: отключение
    socket.on('disconnect', async () => {
      console.log(`❌ WebSocket отключен: ${socket.user.username}`);
      if (socket.roomId) {
        try {
          const sysMsg = await Message.create({
            roomId: socket.roomId,
            userId: socket.user.id,
            username: socket.user.username,
            type: 'system',
            text: `${socket.user.username} покинул игру`
          });
          socket.to(`room_${socket.roomId}`).emit('newMessage', sysMsg);
        } catch (err) {
          console.error(err);
        }
      }
    });
  });

  return io;
}

function getIo() {
  return ioInstance;
}

module.exports = { setupSocket, getIo };