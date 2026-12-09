
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, RoomParticipant, Room, Character } = require('../models');
const Message = require('./models/mongo/Message');
const { rollDice } = require('./utils/dice');

let ioInstance = null;

function setupSocket(server) {
  const allowedOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_ORIGIN ||
    'http://localhost,http://127.0.0.1,http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`CORS: origin ${origin} не разрешён`));
      },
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

    // Системное сообщение о входе/выходе из игровой комнаты.
    const publishRoomSystemMessage = async (roomId, text, excludeSocket = false) => {
      const message = await Message.create({
        roomId,
        userId: socket.user.id,
        username: socket.user.username,
        avatarUrl: socket.user.avatarUrl || null,
        type: 'system',
        text
      });

      const roomName = `room_${roomId}`;
      if (excludeSocket) socket.to(roomName).emit('newMessage', message);
      else io.to(roomName).emit('newMessage', message);
    };

    const leaveSocketRoom = async (roomId = socket.roomId) => {
      if (roomId === undefined || roomId === null || roomId === '') return;
      const numericRoomId = Number(roomId);
      if (!Number.isInteger(numericRoomId)) return;

      const roomName = `room_${numericRoomId}`;
      const wasJoined = socket.rooms.has(roomName);
      if (wasJoined) socket.leave(roomName);
      if (Number(socket.roomId) === numericRoomId) socket.roomId = null;

      if (wasJoined) {
        try {
          await publishRoomSystemMessage(
            numericRoomId,
            `${socket.user.username} покинул игру`
          );
        } catch (err) {
          console.error('Ошибка сообщения о выходе из комнаты:', err);
        }
      }
    };

    // Вход в комнату. Повторный join той же комнаты не создаёт лишнее уведомление.
    socket.on('joinRoom', async (roomId) => {
      try {
        const numericRoomId = Number(roomId);
        if (!Number.isInteger(numericRoomId)) {
          return socket.emit('error', 'Некорректный ID комнаты');
        }

        const room = await Room.findByPk(numericRoomId, {
          attributes: ['id', 'isActive', 'expiresAt']
        });
        if (!room) return socket.emit('error', 'Комната не найдена');
        if (!room.isActive || new Date(room.expiresAt).getTime() <= Date.now()) {
          return socket.emit('error', 'Комната завершена или находится в архиве');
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

        const roomName = `room_${numericRoomId}`;
        if (socket.rooms.has(roomName)) return;

        // Один сокет одновременно участвует только в одной игровой комнате.
        if (socket.roomId && Number(socket.roomId) !== numericRoomId) {
          await leaveSocketRoom(socket.roomId);
        }

        socket.join(roomName);
        socket.roomId = numericRoomId;

        try {
          await publishRoomSystemMessage(
            numericRoomId,
            `${socket.user.username} присоединился к игре`,
            true
          );
        } catch (messageError) {
          console.error('Ошибка сообщения о подключении:', messageError);
        }
      } catch (err) {
        console.error('Ошибка входа в комнату:', err);
        socket.emit('error', 'Не удалось подключиться к комнате');
      }
    });

    // Явный выход из комнаты при переключении страницы или комнаты.
    socket.on('leaveRoom', async (roomId) => {
      await leaveSocketRoom(roomId ?? socket.roomId);
    });

    // Отправка текстового сообщения, в том числе от имени NPC.
    socket.on('chatMessage', async ({ roomId, text, characterId } = {}) => {
      try {
        const numericRoomId = Number(roomId);
        const cleanText = typeof text === 'string' ? text.trim() : '';

        if (!Number.isInteger(numericRoomId) || !cleanText) return;

        if (cleanText.length > 1000) {
          return socket.emit('error', 'Сообщение не должно быть длиннее 1000 символов');
        }

        const room = await Room.findByPk(numericRoomId, {
          attributes: ['id', 'gameMasterId', 'isActive', 'expiresAt']
        });
        if (!room) return socket.emit('error', 'Комната не найдена');
        if (!room.isActive || new Date(room.expiresAt).getTime() <= Date.now()) {
          return socket.emit('error', 'Нельзя отправлять сообщения в завершённую комнату');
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
          if (Number(room.gameMasterId) !== Number(socket.user.id)) {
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

    // Бросок кубиков.
    socket.on('rollDice', async ({ roomId, dice, characterId } = {}, callback) => {
      const respond = (data) => {
        if (typeof callback === 'function') callback(data);
      };

      try {
        const numericRoomId = Number(roomId);
        if (!Number.isInteger(numericRoomId)) {
          return respond({ success: false, error: 'Некорректный ID комнаты' });
        }

        const room = await Room.findByPk(numericRoomId, {
          attributes: ['id', 'gameMasterId', 'isActive', 'expiresAt']
        });
        if (!room) {
          return respond({ success: false, error: 'Комната не найдена' });
        }
        if (!room.isActive || new Date(room.expiresAt).getTime() <= Date.now()) {
          return respond({ success: false, error: 'Нельзя бросать кубики в завершённой комнате' });
        }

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

        const isGM = Number(room.gameMasterId) === Number(socket.user.id);
        let rollCharacter = null;

        // Если персонаж передан явно — проверяем права на его использование.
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
          rollCharacter = await Character.findOne({
            where: {
              id: participant.characterId,
              roomId: numericRoomId,
              isNpc: false
            }
          });
        }

        const result = rollDice(dice);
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

        io.to(`room_${numericRoomId}`).emit('newMessage', tempMsg);
        respond({
          success: true,
          message: tempMsg,
          rollResult: tempMsg.rollResult
        });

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

    // При неожиданном отключении сокет автоматически покидает комнаты,
    // но socket.roomId сохраняется нами для системного уведомления.
    socket.on('disconnect', async () => {
      console.log(`❌ WebSocket отключен: ${socket.user.username}`);
      const disconnectedRoomId = socket.roomId;
      socket.roomId = null;

      if (disconnectedRoomId) {
        try {
          await publishRoomSystemMessage(
            disconnectedRoomId,
            `${socket.user.username} покинул игру`
          );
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
