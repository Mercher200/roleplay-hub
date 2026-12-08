'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Rooms', 'mapImageUrl', { type: Sequelize.TEXT, allowNull: true });
    await queryInterface.addColumn('Rooms', 'gridCols', { type: Sequelize.INTEGER, defaultValue: 10 });
    await queryInterface.addColumn('Rooms', 'gridRows', { type: Sequelize.INTEGER, defaultValue: 10 });
    // Для ключевых точек (если нужно нумеровать клетки)
    await queryInterface.addColumn('Rooms', 'keyPoints', { type: Sequelize.JSONB, defaultValue: [] });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('Rooms', 'mapImageUrl');
    await queryInterface.removeColumn('Rooms', 'gridCols');
    await queryInterface.removeColumn('Rooms', 'gridRows');
    await queryInterface.removeColumn('Rooms', 'keyPoints');
  }
};