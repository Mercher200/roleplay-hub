// server/src/utils/archiveGame.js
const { Room, RoomParticipant, User, GameHistory } = require('../../models');
const Message = require('../models/mongo/Message');
const { getIo } = require('../socket');

async function archiveGame(roomId) {
  // 1. Находим комнату с её создателем
  const room = await Room.findByPk(roomId, {
    include: [{ model: User, as: 'gameMaster', attributes: ['username'] }]
  });
  if (!room) return;

  // 2. Получаем всех участников
  const participants = await RoomParticipant.findAll({
    where: { roomId },
    include: [{ model: User, as: 'user', attributes: ['id', 'username'] }]
  });

  // 3. Формируем массив для JSONB
  const participantsData = participants.map(p => ({
    userId: p.userId,
    username: p.user ? p.user.username : 'Unknown',
    role: p.role
  }));

  // 4. Сохраняем снимок игры в историю
  await GameHistory.create({
    originalRoomId: room.id,
    name: room.name,
    scenario: room.scenario,
    gmUsername: room.gameMaster ? room.gameMaster.username : 'Unknown',
    participants: participantsData,
    finishedAt: new Date()
  });

  // 5. Удаляем сообщения из MongoDB
  await Message.deleteMany({ roomId: room.id });

  // 6. Удаляем саму комнату из PostgreSQL (участники и персонажи удалятся каскадно)
  await room.destroy();
  
  const io = getIo();
  if (io) {
    io.emit('roomDeleted', roomId);
  }

}

module.exports = { archiveGame };