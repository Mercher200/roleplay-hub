'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Rooms', 'gameState', {
      type: Sequelize.JSONB,
      allowNull: false,
      defaultValue: {}
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('Rooms', 'gameState');
  }
};