'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Characters', 'movesCount', { type: Sequelize.INTEGER, defaultValue: 0 });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('Characters', 'movesCount');
  }
};