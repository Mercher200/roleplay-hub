'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('GameHistories', 'stats', { type: Sequelize.JSONB, defaultValue: [] });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('GameHistories', 'stats');
  }
};