// server/models/gamehistory.js
'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class GameHistory extends Model {
    static associate(models) {
    }
  }
  GameHistory.init({
    originalRoomId: DataTypes.INTEGER,
    name: DataTypes.STRING,
    scenario: DataTypes.TEXT,
    gmUsername: DataTypes.STRING,
    participants: DataTypes.JSONB,
    stats: { type: DataTypes.JSONB, defaultValue: [] },
    finishedAt: DataTypes.DATE
  }, { sequelize, modelName: 'GameHistory' });
  return GameHistory;
};