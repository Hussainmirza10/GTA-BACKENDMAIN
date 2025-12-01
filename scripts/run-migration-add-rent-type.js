const { query } = require('../config/database');
const fs = require('fs');
const path = require('path');

async function runMigration() {
  try {
    const sqlFilePath = path.join(__dirname, '../migrations/add_rent_type_to_cars.sql');
    const sql = fs.readFileSync(sqlFilePath, 'utf8');
    
    console.log('Running migration: add_rent_type_to_cars.sql');
    await query(sql);
    console.log('✓ Migration successful: rent_type column added to cars table');
    process.exit(0);
  } catch (error) {
    console.error('✗ Migration error:', error.message);
    // Check if column already exists
    if (error.message && error.message.includes('already exists')) {
      console.log('✓ Column already exists, skipping...');
      process.exit(0);
    }
    process.exit(1);
  }
}

runMigration();



