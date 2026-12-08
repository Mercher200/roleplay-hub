// server/src/utils/archiveGame.js
const { Room, RoomParticipant, User, GameHistory, Character } = require('../../models');
const Message = require('../models/mongo/Message');
const { getIo } = require('../socket');

async function archiveGame(roomId) {
  const room = await Room.findByPk(roomId, {
    include: [{ model: User, as: 'gameMaster', attributes: ['username'] }]
  });
  if (!room) return;

  const participants = await RoomParticipant.findAll({
    where: { roomId },
    include: [{ model: User, as: 'user', attributes: ['id', 'username'] }]
  });

  const participantsData = participants.map(p => ({
    userId: p.userId,
    username: p.user ? p.user.username : 'Unknown',
    role: p.role
  }));

  // Собираем статистику персонажей
  const characters = await Character.findAll({ where: { roomId } });
  const stats = characters.map(c => {
    const owner = participants.find(p => p.characterId === c.id);
    return {
      name: c.name,
      owner: owner?.user?.username || 'НПС',
      isNpc: c.isNpc,
      hp: c.hp,
      initialHp: c.initialHp,
      level: c.level,
      strength: c.strength,
      initialStrength: c.initialStrength,
      dexterity: c.dexterity,
      initialDexterity: c.initialDexterity,
      intelligence: c.intelligence,
      initialIntelligence: c.initialIntelligence,
      movesCount: c.movesCount || 0
    };
  });


  // Сохраняем историю
  const historyRecord = await GameHistory.create({
    originalRoomId: room.id,
    name: room.name,
    scenario: room.scenario,
    gmUsername: room.gameMaster ? room.gameMaster.username : 'Unknown',
    participants: participantsData,
    stats: stats, // <--- Сохраняем стату
    finishedAt: new Date()
  });

  await Message.deleteMany({ roomId: room.id });
  await room.destroy();

  const io = getIo();
  if (io) {
    // Сначала отправляем итоги игры, чтобы открылся экран
    io.emit('gameEnded', { roomId, historyId: historyRecord.id, stats });
    // Чуть позже удаляем комнату из списка у всех
    setTimeout(() => {
      io.emit('roomDeleted', roomId);
    }, 1000);
  }
}

module.exports = { archiveGame };