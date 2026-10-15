const sequelize = require('../config/database'); 
const seedInitialDatabase = require('../scripts/seed');

async function initializeDatabase() {
  try {
    await sequelize.authenticate();
    console.log('Connected to the database.');

    await sequelize.sync({alter:true});
    console.log('Database schema synchronized.');

    await seedInitialDatabase();
    console.log('Database initialization completed successfully.');

  } catch (error) {
    console.error('Error initializing database:', error);
    process.exit(-1);
  } 
}

module.exports = initializeDatabase;
