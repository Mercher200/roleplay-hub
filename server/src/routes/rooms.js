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

const router = express.Router();
const SALT_ROUNDS = 10;

// ==========================================
// ХЕЛПЕР: безопасный объект комнаты (без пароля + оставшееся время)
// ==========================================
const safeRoom = (room) => {
  const plain = room.toJSON ? room.toJSON() : { ...room };
  delete plain.passwordHash;
  
  if (plain.expiresAt) {
    const diffMs = new Date(plain.expiresAt).getTime() - new Date().getTime();
    plain.remainingMinutes = Math.max(0, Math.ceil(diffMs / 60000));
  }
  return plain;
};

// ==========================================
// GET МАРШРУТЫ (Строго в таком порядке!)
// ==========================================

// GET /api/rooms — список всех активных комнат
router.get('/', async (req, res, next) => {
  try {
    const where = req.query.includeArchived === 'true' ? {} : { 
      isActive: true,
      expiresAt: { [Op.gt]: new Date() } // Показываем только живые комнаты
    };

    // Поиск по названию
    if (req.query.search && typeof req.query.search === 'string') {
      const q = req.query.search.trim();
      if (q) where.name = { [Op.iLike]: `%${q}%` };
    }

    const rooms = await Room.findAll({
      where,
      order: [['createdAt', 'DESC']], // Сначала новые
      include: [{ model: User, as: 'gameMaster', attributes: ['id', 'username'] }],
    });
    res.json(rooms.map(safeRoom));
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

// GET /api/rooms/history — история завершенных игр (ДОЛЖЕН БЫТЬ ДО /:id !)
router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const histories = await GameHistory.findAll({
      order: [['finishedAt', 'DESC']]
    });

    // Оставляем только те игры, где наш userId есть в массиве участников
    const myHistories = histories.filter(h => 
      h.participants.some(p => p.userId === req.user.id)
    );

    res.json(myHistories);
  } catch (e) { next(e); }
});

// GET /api/rooms/:id — конкретная комната
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID должен быть числом');

    const room = await Room.findByPk(id, {
      include: [
        { model: User, as: 'gameMaster', attributes: ['id', 'username'] },
        { model: Character, as: 'characters' },
      ],
    });
    if (!room) throw new HttpError(404, 'Комната не найдена');
    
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

    // Проверка: не находимся ли мы уже в активной игре
    const existing = await RoomParticipant.findOne({
      where: { userId: req.user.id },
      include: [{ model: Room, as: 'room', where: { isActive: true, expiresAt: { [Op.gt]: new Date() } }, required: true }]
    });
    if (existing) throw new HttpError(409, 'Вы уже находитесь в активной игре. Завершите её, чтобы создать новую.');

    const { name, scenario, isPrivate = false, maxPlayers = 5, password } = req.body;
    
    const duration = Number(req.body.durationMinutes) || 30;
    if (duration < 10 || duration > 1440) throw new HttpError(400, 'Время жизни от 10 минут до 24 часов');
    
    if (isPrivate && (!password || password.length < 3)) throw new HttpError(400, 'Для закрытой комнаты нужен пароль (от 3 символов)');

    const passwordHash = isPrivate ? await bcrypt.hash(password, SALT_ROUNDS) : null;
    const expiresAt = new Date(Date.now() + duration * 60000);

    const room = await Room.create({
      gameMasterId: req.user.id,
      name: name.trim(),
      scenario,
      isPrivate: Boolean(isPrivate),
      passwordHash,
      maxPlayers,
      expiresAt,
    });

    // Автоматически делаем создателя участником (GM)
    await RoomParticipant.create({ roomId: room.id, userId: req.user.id, role: 'gm' });

    const roomData = safeRoom(room);
    roomData.gameMaster = { id: req.user.id, username: req.user.username };

    // Отправляем WebSocket событие всем в сети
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
    const maxAllowedTime = new Date(new Date(room.createdAt).getTime() + 24 * 60 * 60000); // Лимит 24 часа
    const newExpiresAt = new Date(new Date(room.expiresAt).getTime() + additionalMinutes * 60000);

    if (newExpiresAt > maxAllowedTime) throw new HttpError(400, 'Общее время жизни не может превышать 24 часа');

    await room.update({ expiresAt: newExpiresAt });
    res.json(safeRoom(room));
  } catch (e) { next(e); }
});

// POST /api/rooms/:id/finish — досрочное завершение (история)
router.post('/:id/finish', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await archiveGame(req.room.id);
    res.json({ message: 'Игра завершена и перенесена в историю' });
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/archive — архивация (скрыть)
router.patch('/:id/archive', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await req.room.update({ isActive: false });
    res.json({ message: 'Комната архивирована', id: req.room.id });
  } catch (e) { next(e); }
});

// PATCH /api/rooms/:id/reopen — открыть снова
router.patch('/:id/reopen', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    await req.room.update({ isActive: true });
    res.json({ message: 'Комната снова активна', id: req.room.id });
  } catch (e) { next(e); }
});

// DELETE /api/rooms/:id
router.delete('/:id', requireAuth, requireRoomGM, async (req, res, next) => {
  try {
    const count = await Character.count({ where: { roomId: req.room.id } });
    if (count > 0) throw new HttpError(409, 'Нельзя удалить комнату с персонажами');
    await req.room.destroy();
    res.status(204).send();
  } catch (e) { next(e); }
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
    
    // Проверка на истечение времени
    if (!room.isActive || new Date(room.expiresAt) < new Date()) {
      throw new HttpError(410, 'Срок жизни этой комнаты истек');
    }

    // Ищем текущую активную комнату юзера
    const existing = await RoomParticipant.findOne({
      where: { userId: req.user.id },
      include: [{ model: Room, as: 'room', required: true }],
    });
    
    if (existing) {
      const isExpired = new Date(existing.room.expiresAt) < new Date();
      
      if (existing.room.isActive && !isExpired) {
        if (existing.roomId === id) throw new HttpError(409, 'Вы уже в этой комнате');
        throw new HttpError(409, 'Вы уже в другой активной комнате. Сначала покиньте её.');
      } else {
        // Если старая комната сгорела, но Cron ее еще не удалил — принудительно очищаем запись
        await existing.destroy();
      }
    }

    const role = room.gameMasterId === req.user.id ? 'gm' : 'player';

    // Проверка пароля (только для игроков)
    if (role === 'player' && room.isPrivate) {
      const { password } = req.body;
      if (!password) throw new HttpError(400, 'Для закрытой комнаты требуется пароль');
      const ok = await bcrypt.compare(password, room.passwordHash || '');
      if (!ok) throw new HttpError(403, 'Неверный пароль комнаты');
    }

    // Проверка лимита игроков
    if (role === 'player') {
      const playersCount = await RoomParticipant.count({ where: { roomId: id, role: 'player' } });
      if (playersCount >= room.maxPlayers) {
        throw new HttpError(409, `Комната заполнена (максимум ${room.maxPlayers} игроков)`);
      }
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
    const io = getIo();
    if (io) io.emit('roomDeleted', req.room.id); // <-- Добавить

    res.status(204).send();
    res.json({ message: 'Игрок исключён из комнаты', userId });
  } catch (e) { next(e); }
});

module.exports = router;