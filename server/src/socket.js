// server/src/socket.js
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, RoomParticipant } = require('../models'); // Sequelize модели
const Message = require('./models/mongo/Message'); // Mongoose модель
const { rollDice } = require('./utils/dice');

function setupSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: 'http://localhost:5173', // Адрес нашего React-приложения
      methods: ['GET', 'POST']
    }
  });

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

    // Событие: вход в комнату
    socket.on('joinRoom', async (roomId) => {
      try {
        // Проверяем, что пользователь реально вступил в комнату
        const participant = await RoomParticipant.findOne({
          where: { roomId, userId: socket.user.id }
        });
        if (!participant) {
          return socket.emit('error', 'Вы не участник этой комнаты');
        }

        socket.join(`room_${roomId}`);
        socket.roomId = roomId;

        // Системное уведомление о входе
        const sysMsg = await Message.create({
          roomId,
          userId: socket.user.id,
          username: socket.user.username,
          type: 'system',
          text: `${socket.user.username} подключился к игре`
        });

        socket.to(`room_${roomId}`).emit('newMessage', sysMsg);
      } catch (err) {
        console.error(err);
      }
    });

    // Событие: текстовое сообщение
    socket.on('chatMessage', async ({ roomId, text }) => {
      try {
        if (!text.trim()) return;

        const message = await Message.create({
          roomId,
          userId: socket.user.id,
          username: socket.user.username,
          type: 'chat',
          text: text.trim()
        });

        // Отправляем всем в комнате (включая себя)
        io.to(`room_${roomId}`).emit('newMessage', message);
      } catch (err) {
        console.error(err);
      }
    });

    // Событие: бросок кубика
    socket.on('rollDice', async ({ roomId, dice }, callback) => {
      try {
        const result = rollDice(dice);
        
        const message = await Message.create({
          roomId,
          userId: socket.user.id,
          username: socket.user.username,
          type: 'roll',
          text: '',
          rollResult: result
        });

        io.to(`room_${roomId}`).emit('newMessage', message);
        
        // Подтверждение клиенту, что бросок успешен
        if (callback) callback({ success: true, message });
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

module.exports = { setupSocket };