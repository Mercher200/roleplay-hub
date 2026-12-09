
const mongoose = require('mongoose');

const rollResultSchema = new mongoose.Schema({
  dice: {
    type: String,
    required: true
  },
  count: {
    type: Number,
    required: true
  },
  sides: {
    type: Number,
    required: true
  },
  rolls: {
    type: [Number],
    required: true
  },
  modifier: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    required: true
  },
  // Пока true — клиент показывает анимацию броска
  isRolling: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const messageSchema = new mongoose.Schema({
  roomId: {
    type: Number,
    required: true,
    index: true
  },

  // ID реального пользователя, который отправил сообщение
  userId: {
    type: Number,
    required: true
  },

  // Имя автора или персонажа, от имени которого отправлено сообщение
  username: {
    type: String,
    required: true
  },

  // URL аватара пользователя или персонажа
  avatarUrl: {
    type: String,
    default: null
  },

  // ID персонажа, если сообщение отправлено от его имени
  characterId: {
    type: Number,
    default: null,
    index: true
  },

  // Отображаемое имя персонажа
  speakerName: {
    type: String,
    default: null
  },

  type: {
    type: String,
    enum: ['chat', 'roll', 'system'],
    required: true
  },

  text: {
    type: String,
    default: ''
  },

  rollResult: {
    type: rollResultSchema,
    default: null
  },

  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

module.exports = mongoose.model('Message', messageSchema);
