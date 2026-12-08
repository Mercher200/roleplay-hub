'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Characters', 'initialHp', { type: Sequelize.INTEGER, defaultValue: 10 });
    await queryInterface.addColumn('Characters', 'initialStrength', { type: Sequelize.INTEGER, defaultValue: 10 });
    await queryInterface.addColumn('Characters', 'initialDexterity', { type: Sequelize.INTEGER, defaultValue: 10 });
    await queryInterface.addColumn('Characters', 'initialIntelligence', { type: Sequelize.INTEGER, defaultValue: 10 });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('Characters', 'initialHp');
    await queryInterface.removeColumn('Characters', 'initialStrength');
    await queryInterface.removeColumn('Characters', 'initialDexterity');
    await queryInterface.removeColumn('Characters', 'initialIntelligence');
  }
};