
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, RoomParticipant, Room, Character } = require('../models');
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

  // Авторизация через JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Требуется авторизация'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findByPk(decoded.id, {
        attributes: ['id', 'username', 'avatarUrl']
      });

      if (!user) return next(new Error('Пользователь не найден'));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Недействительный токен'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 WebSocket подключен: ${socket.user.username} (${socket.id})`);

    // Вход в комнату
    socket.on('joinRoom', async (roomId) => {
      try {
        const numericRoomId = Number(roomId);

        if (!Number.isInteger(numericRoomId)) {
          return socket.emit('error', 'Некорректный ID комнаты');
        }

        const participant = await RoomParticipant.findOne({
          where: {
            roomId: numericRoomId,
            userId: socket.user.id
          }
        });

        if (!participant) {
          return socket.emit('error', 'Вы не участник этой комнаты');
        }

        socket.join(`room_${numericRoomId}`);
        socket.roomId = numericRoomId;

      } catch (err) {
        console.error('Ошибка входа в комнату:', err);
      }
    });

    // Отправка текстового сообщения, в том числе от имени NPC
    socket.on('chatMessage', async ({ roomId, text, characterId } = {}) => {
      try {
        const numericRoomId = Number(roomId);
        const cleanText = typeof text === 'string' ? text.trim() : '';

        if (!Number.isInteger(numericRoomId) || !cleanText) return;

        if (cleanText.length > 1000) {
          return socket.emit('error', 'Сообщение не должно быть длиннее 1000 символов');
        }

        const participant = await RoomParticipant.findOne({
          where: {
            roomId: numericRoomId,
            userId: socket.user.id
          }
        });

        if (!participant) {
          return socket.emit('error', 'Вы не участник этой комнаты');
        }

        let speakerName = socket.user.username;
        let avatarUrl = socket.user.avatarUrl || null;
        let npcId = null;

        if (characterId !== undefined && characterId !== null && characterId !== '') {
          const room = await Room.findByPk(numericRoomId, {
            attributes: ['id', 'gameMasterId']
          });

          if (!room || Number(room.gameMasterId) !== Number(socket.user.id)) {
            return socket.emit('error', 'Только GM может говорить от имени NPC');
          }

          const npc = await Character.findOne({
            where: {
              id: Number(characterId),
              roomId: numericRoomId,
              isNpc: true
            }
          });

          if (!npc) {
            return socket.emit('error', 'NPC не найден в этой комнате');
          }

          speakerName = npc.name;
          avatarUrl = npc.avatarUrl || null;
          npcId = npc.id;
        }

        const message = await Message.create({
          roomId: numericRoomId,
          userId: socket.user.id,
          username: speakerName,
          avatarUrl,
          characterId: npcId,
          speakerName: npcId ? speakerName : null,
          type: 'chat',
          text: cleanText
        });

        io.to(`room_${numericRoomId}`).emit('newMessage', message);
      } catch (err) {
        console.error('Ошибка отправки сообщения:', err);
        socket.emit('error', 'Не удалось отправить сообщение');
      }
    });

    // Бросок кубиков
    socket.on('rollDice', async ({ roomId, dice, characterId } = {}, callback) => {
      const respond = (data) => {
        if (typeof callback === 'function') callback(data);
      };

      try {
        const numericRoomId = Number(roomId);

        if (!Number.isInteger(numericRoomId)) {
          return respond({ success: false, error: 'Некорректный ID комнаты' });
        }

        // Проверяем участие пользователя
        const participant = await RoomParticipant.findOne({
          where: {
            roomId: numericRoomId,
            userId: socket.user.id
          }
        });

        if (!participant) {
          return respond({
            success: false,
            error: 'Вы не участник этой комнаты'
          });
        }

        const room = await Room.findByPk(numericRoomId, {
          attributes: ['id', 'gameMasterId']
        });

        if (!room) {
          return respond({ success: false, error: 'Комната не найдена' });
        }

        const isGM = Number(room.gameMasterId) === Number(socket.user.id);

        let rollCharacter = null;

        // Если персонаж передан явно — проверяем права на его использование
        if (characterId !== undefined && characterId !== null && characterId !== '') {
          rollCharacter = await Character.findOne({
            where: {
              id: Number(characterId),
              roomId: numericRoomId
            }
          });

          if (!rollCharacter) {
            return respond({
              success: false,
              error: 'Персонаж для броска не найден'
            });
          }

          // Игрок может бросать только за своего персонажа.
          // NPC и чужими персонажами может пользоваться только GM.
          if (
            !isGM &&
            (
              Number(participant.characterId) !== Number(rollCharacter.id) ||
              rollCharacter.isNpc
            )
          ) {
            return respond({
              success: false,
              error: 'Нельзя бросать кубик от имени этого персонажа'
            });
          }
        } else if (participant.characterId) {
          // Если персонаж не указан, используем персонажа участника
          rollCharacter = await Character.findOne({
            where: {
              id: participant.characterId,
              roomId: numericRoomId,
              isNpc: false
            }
          });
        }

        // Генерируем результат на сервере
        const result = rollDice(dice);

        // Создаём сообщение с флагом анимации
        const tempMsg = await Message.create({
          roomId: numericRoomId,
          userId: socket.user.id,
          username: rollCharacter?.name || socket.user.username,
          speakerName: rollCharacter?.name || null,
          avatarUrl: rollCharacter?.avatarUrl || socket.user.avatarUrl || null,
          characterId: rollCharacter?.id || null,
          type: 'roll',
          text: '',
          rollResult: {
            ...result,
            isRolling: true
          }
        });

        // Всем участникам комнаты отправляем начало броска
        io.to(`room_${numericRoomId}`).emit('newMessage', tempMsg);

        // Клиенту возвращаем сообщение и результат
        respond({
          success: true,
          message: tempMsg,
          rollResult: tempMsg.rollResult
        });

        // По завершении анимации фиксируем результат
        setTimeout(async () => {
          try {
            const updatedMsg = await Message.findByIdAndUpdate(
              tempMsg._id,
              { $set: { 'rollResult.isRolling': false } },
              { returnDocument: 'after' }
            );

            if (updatedMsg) {
              io.to(`room_${numericRoomId}`).emit('messageUpdated', updatedMsg);
            }
          } catch (err) {
            console.error('Ошибка обновления результата броска:', err);
          }
        }, 2000);

      } catch (err) {
        console.error('Ошибка броска кубика:', err);

        respond({
          success: false,
          error: err.message || 'Не удалось бросить кубик'
        });
      }
    });

    // Отключение пользователя
    socket.on('disconnect', async () => {
      console.log(`❌ WebSocket отключен: ${socket.user.username}`);

      if (socket.roomId) {
        try {
          const sysMsg = await Message.create({
            roomId: socket.roomId,
            userId: socket.user.id,
            username: socket.user.username,
            avatarUrl: socket.user.avatarUrl || null,
            type: 'system',
            text: `${socket.user.username} покинул игру`
          });

          socket.to(`room_${socket.roomId}`).emit('newMessage', sysMsg);
        } catch (err) {
          console.error('Ошибка сообщения об отключении:', err);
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
