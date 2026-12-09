// server/src/routes/rooms.js
const express = require('express');
const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const { Room, User, Character, RoomParticipant, GameHistory } = require('../../models');
const HttpError = require('../utils/HttpError');
const { validateRoomBody } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { requireRoomGM } = require('../middleware/roomAccess');
const { archiveGame } = require('../utils/archiveGame');
const { getIo } = require('../socket');
const Message = require('../models/mongo/Message');
const { isMongoReady } = require('../mongo');
const router = express.Router();
const SALT_ROUNDS = 10;

// ==========================================
// ХЕЛПЕР: безопасный объект комнаты (без пароля + оставшееся время)
// ==========================================
const safeRoom = (room) => {
  const plain = room.toJSON ? room.toJSON() : { ...room };
  delete plain.passwordHash;

  if (plain.expiresAt) {
    const diffMs = new Date(plain.expiresAt).getTime() - Date.now();
    plain.remainingMinutes = Math.max(0, Math.ceil(diffMs / 60000));
  }
  return plain;
};

// В каталоге закрытых комнат показываем только карточку-приглашение,
// не раскрывая сценарий и настройки карты до успешного входа.
const roomListItem = (room) => {
  const plain = safeRoom(room);
  if (plain.isPrivate) {
    plain.scenario = 'Описание доступно после входа в комнату';
    delete plain.mapImageUrl;
    delete plain.keyPoints;
    delete plain.gameState;
  }
  return plain;
};

// ==========================================
// ХЕЛПЕР: Собирает полные данные комнаты и рассылает всем через WebSocket
// ==========================================
async function broadcastRoomUpdate(roomId) {
  try {
    const room = await Room.findByPk(roomId, {
      include: [
        {
          model: User,
          as: 'gameMaster',
          attributes: ['id', 'username', 'avatarUrl']
        },
        {
          model: Character,
          as: 'characters'
        },
        {
          model: RoomParticipant,
          as: 'participants',
          include: [{
            model: User,
            as: 'user',
            attributes: ['id', 'username', 'avatarUrl']
          }]
        }
      ]
    });
    if (room) {
      const io = getIo();
      if (io) io.to(`room_${roomId}`).emit('roomUpdated', safeRoom(room));
    }
  } catch (e) {
    console.error('Ошибка рассылки WebSocket:', e);
  }
}

// ==========================================
// GET МАРШРУТЫ (Строго в таком порядке!)
// ==========================================

// GET /api/rooms — каталог активных комнат для авторизованных пользователей
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const where = includeArchived
      ? {}
      : { isActive: true, expiresAt: { [Op.gt]: new Date() } };

    // Архивные комнаты видны только их GM и бывшим участникам.
    if (includeArchived) {
      const memberships = await RoomParticipant.findAll({
        where: { userId: req.user.id },
        attributes: ['roomId'],
      });
      const roomIds = memberships.map((item) => item.roomId);
      where[Op.or] = [
        { gameMasterId: req.user.id },
        { id: { [Op.in]: roomIds } },
      ];
    }

    if (req.query.search && typeof req.query.search === 'string') {
      const q = req.query.search.trim();
      if (q) where.name = { [Op.iLike]: `%${q}%` };
    }

    const rooms = await Room.findAll({
      where,
      order: [['createdAt', 'DESC']],
      include: [{ model: User, as: 'gameMaster', attributes: ['id', 'username'] }],
    });
    res.json(rooms.map(roomListItem));
  } catch (e) { next(e); }
});

// GET /api/rooms/active — текущая активная комната пользователя
router.get('/active', requireAuth, async (req, res, next) => {
  try {
    const participant = await RoomParticipant.findOne({
      where: { userId: req.user.id },
      include: [{
        model: Room,
        as: 'room',
        where: { isActive: true, expiresAt: { [Op.gt]: new Date() } },
        required: true,
        include: [{ model: User, as: 'gameMaster', attributes: ['id', 'username'] }]
      }]
    });

    if (!participant) return res.json(null);
    
    const roomData = safeRoom(participant.room);
    roomData.myRole = participant.role;
    roomData.myCharacterId = participant.characterId;
    
    res.json(roomData);
  } catch (e) { next(e); }
});

// GET /api/rooms/history — история завершенных игр
router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const histories = await GameHistory.findAll({
      order: [['finishedAt', 'DESC']]
    });

    const myHistories = histories.filter(h => 
      h.participants.some(p => p.userId === req.user.id)
    );

    res.json(myHistories);
  } catch (e) { next(e); }
});

// GET /api/rooms/:id — конкретная комната
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID должен быть числом');

    const room = await Room.findByPk(id, {
      include: [
        { model: User, as: 'gameMaster', attributes: ['id', 'username', 'avatarUrl'] },
        { model: Character, as: 'characters' },
        {
          model: RoomParticipant,
          as: 'participants',
          include: [{ model: User, as: 'user', attributes: ['id', 'username', 'avatarUrl'] }]
        }
      ],
    });
    if (!room) throw new HttpError(404, 'Комната не найдена');

    const isGM = Number(room.gameMasterId) === Number(req.user.id);
    const isParticipant = room.participants?.some(
      (participant) => Number(participant.userId) === Number(req.user.id)
    );

    if (!isGM && !isParticipant) {
      if (!room.isActive || new Date(room.expiresAt).getTime() <= Date.now()) {
        throw new HttpError(404, 'Комната не найдена');
      }

      // До входа пользователь получает только данные, нужные для экрана приглашения.
      const preview = safeRoom(room);
      delete preview.scenario;
      delete preview.mapImageUrl;
      delete preview.keyPoints;
      delete preview.gameState;
      preview.characters = [];
      preview.participants = [];
      return res.json(preview);
    }

    res.json(safeRoom(room));
  } catch (e) { next(e); }
});

// ==========================================
// СОЗДАНИЕ И ИЗМЕНЕНИЕ КОМНАТ
// ==========================================

// POST /api/rooms — создание
router.post('/', requireAuth, async (req, res, next) => {
  try {
    validateRoomBody(req.body);
   const { name, scenario, isPrivate = false, maxPlayers = 5, password, characters, mapImageUrl, gridCols = 10, gridRows = 10, keyPoints = [] } = req.body;
    
    const duration = Number(req.body.durationMinutes) || 30;
    if (duration < 10 || duration > 1440) {
      throw new HttpError(400, 'Время жизни должно быть от 10 минут до 24 часов');
    }

    if (isPrivate && (!password || password.length < 3)) {
      throw new HttpError(400, 'Для закрытой комнаты нужен пароль (минимум 3 символа)');
    }

    // Проверка, не в игре ли он уже
    const existing = await RoomParticipant.findOne({
      where: { userId: req.user.id },
      include: [{ model: Room, as: 'room', where: { isActive: true, expiresAt: { [Op.gt]: new Date() } }, required: true }]
    });
    if (existing) throw new HttpError(409, 'Вы уже участвуете в активной игре.');

    const passwordHash = isPrivate ? await bcrypt.hash(password, SALT_ROUNDS) : null;
    const expiresAt = new Date(Date.now() + duration * 60000);

    if (!characters || characters.length === 0) {
      throw new HttpError(400, 'Для создания игры необходимо добавить хотя бы одного персонажа');
    }

    const room = await Room.create({
      gameMasterId: req.user.id,
      name: name.trim(),
      scenario,
      isPrivate: Boolean(isPrivate),
      passwordHash,
      maxPlayers,
      expiresAt,
      mapImageUrl, 
      gridCols, 
      gridRows, 
      keyPoints,
    });

        const charsToCreate = characters.map(c => ({
          roomId: room.id,
          name: c.name,
          race: c.race,
          class: c.class,
          level: Math.min(c.level || 1, 20),
          hp: Math.min(c.hp, 10000), 
          maxHp: 10000,
          strength: c.strength || 10,
          dexterity: c.dexterity || 10,
          intelligence: c.intelligence || 10,
          description: c.description || '',
          isNpc: c.isNpc || false,      
          posX: c.posX ?? null,         
          posY: c.posY ?? null,
          avatarUrl: c.avatarUrl || null,
          initialHp: Math.min(c.hp, 10000),
          initialStrength: c.strength || 10,
          initialDexterity: c.dexterity || 10,
          initialIntelligence: c.intelligence || 10,
        }));
    await Character.bulkCreate(charsToCreate);
    await RoomParticipant.create({ roomId: room.id, userId: req.user.id, role: 'gm' });

    const roomData = safeRoom(room);
    roomData.gameMaster = { id: req.user.id, username: req.user.username };
    
    const io = getIo();
    if (io) io.emit('roomCreated', roomData);

    res.status(201).json(roomData);
  } catch (e) { next(e); }
});

// PUT /api/rooms/:id — обновление информации
router.put('/:id', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    const room = req.room;
    validateRoomBody({ ...room.toJSON(), ...req.body });
    await room.update({
      name: req.body.name.trim(),
      scenario: req.body.scenario,
      isPrivate: req.body.isPrivate !== undefined ? Boolean(req.body.isPrivate) : room.isPrivate,
      maxPlayers: req.body.maxPlayers ?? room.maxPlayers,
    });
    
    await broadcastRoomUpdate(room.id);
    res.json(safeRoom(room));
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/extend — продление времени
router.patch('/:id/extend', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    const { additionalMinutes } = req.body;
    
    if (![15, 30, 60].includes(additionalMinutes)) {
      throw new HttpError(400, 'Можно продлить только на 15, 30 или 60 минут');
    }

    const room = req.room;
    const maxAllowedTime = new Date(new Date(room.createdAt).getTime() + 24 * 60 * 60000);
    const newExpiresAt = new Date(new Date(room.expiresAt).getTime() + additionalMinutes * 60000);

    if (newExpiresAt > maxAllowedTime) throw new HttpError(400, 'Общее время жизни не может превышать 24 часа');

    await room.update({ expiresAt: newExpiresAt });
    
    await broadcastRoomUpdate(room.id);
    res.json(safeRoom(room));
  } catch (e) { next(e); }
});

// POST /api/rooms/:id/finish — завершение игры
router.post('/:id/finish', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await archiveGame(req.room.id);
    res.json({ message: 'Игра завершена и перенесена в историю' });
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/archive — архивация
router.patch('/:id/archive', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await req.room.update({ isActive: false });
    await broadcastRoomUpdate(req.room.id);
    res.json({ message: 'Комната архивирована', id: req.room.id });
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/reopen
router.patch('/:id/reopen', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await req.room.update({ isActive: true });
    await broadcastRoomUpdate(req.room.id);
    res.json({ message: 'Комната снова активна', id: req.room.id });
  } catch (e) { next(e); }
});

// DELETE /api/rooms/:id
router.delete('/:id', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    const count = await Character.count({
      where: { roomId: req.room.id }
    });

    if (count > 0) {
      throw new HttpError(409, 'Нельзя удалить комнату с персонажами');
    }
    const roomId = req.room.id;
    if (!isMongoReady()) {
      throw new HttpError(
        503,
        'MongoDB недоступна. Комната не удалена, попробуйте позже.'
      );
    }

    const result = await Message.deleteMany({ roomId });

    console.log(
      `Удалена комната ${roomId}. Удалено сообщений: ${result.deletedCount}`
    );

    await req.room.destroy();
    const io = getIo();
    if (io) io.emit('roomDeleted', roomId);

    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

// ==========================================
// УЧАСТНИКИ (JOIN / LEAVE / KICK)
// ==========================================

// POST /api/rooms/:id/join — вход в комнату
router.post('/:id/join', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const room = await Room.findByPk(id);
    if (!room) throw new HttpError(404, 'Комната не найдена');
    
    if (!room.isActive || new Date(room.expiresAt) < new Date()) {
      throw new HttpError(410, 'Срок жизни этой комнаты истек');
    }

    const existingMemberships = await RoomParticipant.findAll({
      where: { userId: req.user.id },
      include: [{ model: Room, as: 'room', required: true }],
    });

    const activeMembership = existingMemberships.find((membership) =>
      membership.room?.isActive &&
      new Date(membership.room.expiresAt).getTime() > Date.now()
    );

    if (activeMembership) {
      if (Number(activeMembership.roomId) === id) {
        throw new HttpError(409, 'Вы уже в этой комнате');
      }
      throw new HttpError(409, 'Вы уже в другой активной комнате. Сначала покиньте её.');
    }

    const role = room.gameMasterId === req.user.id ? 'gm' : 'player';

    if (role === 'player' && room.isPrivate) {
      const { password } = req.body;
      if (!password) throw new HttpError(400, 'Для закрытой комнаты требуется пароль');
      const ok = await bcrypt.compare(password, room.passwordHash || '');
      if (!ok) throw new HttpError(403, 'Неверный пароль комнаты');
    }

    if (role === 'player') {
      const playersCount = await RoomParticipant.count({ where: { roomId: id, role: 'player' } });
      if (playersCount >= room.maxPlayers) {
        throw new HttpError(409, `Комната заполнена (максимум ${room.maxPlayers} игроков)`);
      }
    }

    // После завершения/истечения старых сессий удаляем все устаревшие связи.
    // Это не переносит старых персонажей: новые персонажи принадлежат только новой комнате.
    const staleMemberships = existingMemberships.filter((membership) =>
      !membership.room?.isActive ||
      new Date(membership.room.expiresAt).getTime() <= Date.now()
    );
    if (staleMemberships.length) {
      await RoomParticipant.destroy({
        where: { id: staleMemberships.map((membership) => membership.id) },
      });
    }

    let characterId = null;
    if (role === 'player' && req.body.characterId) {
      const cid = Number(req.body.characterId);
      const character = await Character.findByPk(cid);
      if (!character || character.roomId !== id) throw new HttpError(400, 'Персонаж не из этой комнаты');
      const taken = await RoomParticipant.findOne({ where: { roomId: id, characterId: cid } });
      if (taken) throw new HttpError(409, 'Этот персонаж уже занят');
      characterId = cid;
    }

    const participant = await RoomParticipant.create({ roomId: id, userId: req.user.id, characterId, role });
    
    // ОПОВЕЩАЕМ ВСЕХ О ВХОДЕ НОВОГО ИГРОКА
    await broadcastRoomUpdate(id);
    
    res.status(201).json(participant);
  } catch (e) { next(e); }
});

// POST /api/rooms/:id/leave — выйти из комнаты
router.post('/:id/leave', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const participant = await RoomParticipant.findOne({ where: { roomId: id, userId: req.user.id } });
    if (!participant) throw new HttpError(404, 'Вы не участник этой комнаты');
    if (participant.role === 'gm') throw new HttpError(409, 'GM не может покинуть свою комнату. Архивируйте её.');
    
    await participant.destroy();
    
    // ОПОВЕЩАЕМ ВСЕХ, ЧТО ИГРОК ВЫШЕЛ
    await broadcastRoomUpdate(id);
    
    res.status(204).send();
  } catch (e) { next(e); }
});

// DELETE /api/rooms/:id/participants/:userId — кик игрока
router.delete('/:id/participants/:userId', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    if (userId === req.user.id) throw new HttpError(400, 'Нельзя кикнуть самого себя');
    
    const participant = await RoomParticipant.findOne({ where: { roomId: req.room.id, userId } });
    if (!participant) throw new HttpError(404, 'Участник не найден');
    
    await participant.destroy();
    
    // ОПОВЕЩАЕМ ВСЕХ О КИКЕ (в том числе самого кикнутого)
    await broadcastRoomUpdate(req.room.id);

    // ИСПРАВЛЕН БАГ: убран двойной res.send()
    res.json({ message: 'Игрок исключён из комнаты', userId });
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/assign-character
router.patch('/:id/assign-character', requireAuth, async (req, res, next) => {
  try {
    const roomId = Number(req.params.id);
    const { characterId } = req.body;
    if (!Number.isInteger(characterId)) throw new HttpError(400, 'characterId обязателен');

    const room = await Room.findByPk(roomId);
    if (!room || !room.isActive || new Date(room.expiresAt) < new Date()) {
      throw new HttpError(410, 'Комната недоступна');
    }

    const participant = await RoomParticipant.findOne({ where: { roomId, userId: req.user.id } });
    if (!participant) throw new HttpError(403, 'Вы не участник комнаты');
    if (participant.role === 'gm') throw new HttpError(403, 'ГМ не выбирает персонажа');

    const character = await Character.findByPk(characterId);
    if (!character || character.roomId !== roomId) throw new HttpError(400, 'Персонаж не из этой комнаты');

    const taken = await RoomParticipant.findOne({ where: { roomId, characterId } });
    if (taken) throw new HttpError(409, 'Этот персонаж уже занят другим игроком');

    await participant.update({ characterId });

    // ОПОВЕЩАЕМ ВСЕХ О ВЫБОРЕ ПЕРСОНАЖА
    await broadcastRoomUpdate(roomId);

    res.json(participant);
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/game-state — управление ходами
router.patch('/:id/game-state', requireAuth, async (req, res, next) => {
  try {
    const roomId = Number(req.params.id);
    const room = await Room.findByPk(roomId);
    if (!room) throw new HttpError(404, 'Комната не найдена');

    const isGM = room.gameMasterId === req.user.id;
    const { action, payload } = req.body;
    
    // Создаем копию объекта, чтобы Sequelize увидел изменения
    let state = room.gameState ? { ...room.gameState } : {};

    if (action === 'set-turn') {
      if (!isGM) throw new HttpError(403, 'Только ГМ может давать ход');
      state = { activePlayerId: payload.playerId, pendingMove: null, diceResult: null };
    } 
    // НОВОЕ ДЕЙСТВИЕ: Перемещение ГМом
    else if (action === 'gm-move') {
      if (!isGM) throw new HttpError(403, 'Только ГМ может двигать персонажей');
      const character = await Character.findOne({ where: { id: payload.characterId, roomId } });
      if (!character) throw new HttpError(404, 'Персонаж не найден в этой комнате');
      await character.update({
        posX: Number(payload.toX),
        posY: Number(payload.toY),
        movesCount: (character.movesCount || 0) + 1
      });
      const io = getIo();
      if (io) io.to(`room_${roomId}`).emit('characterUpdated', character.toJSON());
    }
    else if (action === 'preview-move') {
      if (state.activePlayerId !== req.user.id) throw new HttpError(403, 'Сейчас не ваш ход');
      // Сохраняем координаты, но статус ставим "previewing" (предпросмотр)
      state = { ...state, pendingMove: { ...payload, status: 'previewing' }, diceResult: null };
    }
    else if (action === 'propose-move') {
      if (state.activePlayerId !== req.user.id) throw new HttpError(403, 'Сейчас не ваш ход');
      // Меняем статус на "pending_approval" (ожидает ГМа)
      state = { ...state, pendingMove: { ...state.pendingMove, status: 'pending_approval' } };
    }
    else if (action === 'request-roll') {
      if (!isGM) throw new HttpError(403, 'Только ГМ может запросить бросок');
      if (state.pendingMove) state = { ...state, pendingMove: { ...state.pendingMove, status: 'needs_dice' } };
    }
    else if (action === 'submit-roll') {
      if (!state.pendingMove) throw new HttpError(400, 'Нет активного хода');
      if (state.activePlayerId !== req.user.id && !isGM) throw new HttpError(403, 'Нет прав на бросок');
      state = { 
        ...state, 
        diceResult: payload.rollResult, 
        pendingMove: { ...state.pendingMove, status: 'ready_for_approval' } 
      };
    }
    else if (action === 'approve-move') {
      if (!isGM) throw new HttpError(403, 'Только ГМ может подтвердить ход');
      if (state.pendingMove) {
        const character = await Character.findOne({ where: { id: state.pendingMove.characterId, roomId } });
        if (!character) throw new HttpError(404, 'Персонаж не найден в этой комнате');
        await character.update({
          posX: Number(state.pendingMove.toX),
          posY: Number(state.pendingMove.toY),
          movesCount: (character.movesCount || 0) + 1
        });
        const io = getIo();
        if (io) io.to(`room_${roomId}`).emit('characterUpdated', character.toJSON());
      }
      state = { activePlayerId: null, pendingMove: null, diceResult: null };
    }
    else if (action === 'cancel-move') {
      if (state.activePlayerId !== req.user.id) {
        throw new HttpError(403, 'Отменить свой ход может только активный игрок');
      }
      if (!state.pendingMove) throw new HttpError(400, 'Нет хода для отмены');

      // Сбрасываем только выбранное перемещение, но сохраняем текущего игрока.
      // Игрок сможет выбрать другую клетку, не теряя свой ход.
      state = { ...state, pendingMove: null, diceResult: null };
    }
    else if (action === 'reject-move') {
      if (!isGM) throw new HttpError(403, 'Только ГМ может отклонить ход');
      state = { activePlayerId: null, pendingMove: null, diceResult: null };
    }

    await room.update({ gameState: state });
    await broadcastRoomUpdate(roomId);
    res.json(state);
  } catch (e) { next(e); }
});

module.exports = router;