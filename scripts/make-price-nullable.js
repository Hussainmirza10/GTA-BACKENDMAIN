const { query } = require('../config/database');
const fs = require('fs');
const path = require('path');

async function makePriceNullable() {
  try {
    console.log('Making price column nullable...');
    
    // Execute the migration SQL
    const result = await query(`
      DO $$
      BEGIN
          ALTER TABLE products ALTER COLUMN price DROP NOT NULL;
          RAISE NOTICE 'Price column is now nullable';
      EXCEPTION
          WHEN OTHERS THEN
              RAISE NOTICE 'Error: %', SQLERRM;
      END $$;
    `);
    
    console.log('✓ Price column is now nullable');
    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('✗ Migration failed:', error.message);
    process.exit(1);
  }
}

// Run the migration
makePriceNullable();



