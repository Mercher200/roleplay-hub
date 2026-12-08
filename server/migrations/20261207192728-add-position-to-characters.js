'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Characters', 'isNpc', { type: Sequelize.BOOLEAN, defaultValue: false });
    await queryInterface.addColumn('Characters', 'posX', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addColumn('Characters', 'posY', { type: Sequelize.INTEGER, allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('Characters', 'isNpc');
    await queryInterface.removeColumn('Characters', 'posX');
    await queryInterface.removeColumn('Characters', 'posY');
  }
};