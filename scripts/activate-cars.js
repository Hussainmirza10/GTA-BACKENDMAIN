const { query } = require('../config/database');

async function activateCars() {
  try {
    console.log('Activating all cars...');
    
    // Activate all cars that are currently inactive
    const result = await query(`
      UPDATE cars 
      SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP 
      WHERE is_active = FALSE
      RETURNING id, make, model, category, is_active;
    `);
    
    if (result.rows.length > 0) {
      console.log(`✓ Activated ${result.rows.length} cars:`);
      result.rows.forEach(car => {
        console.log(`  - ${car.make} ${car.model} (${car.category}) - ID: ${car.id}`);
      });
    } else {
      console.log('No inactive cars found to activate.');
    }
    
    // Verify activation
    const verifyResult = await query(`
      SELECT COUNT(*) as total, 
             COUNT(CASE WHEN is_active = TRUE THEN 1 END) as active,
             COUNT(CASE WHEN is_active = FALSE THEN 1 END) as inactive
      FROM cars;
    `);
    
    const stats = verifyResult.rows[0];
    console.log('\nCar Statistics:');
    console.log(`  Total cars: ${stats.total}`);
    console.log(`  Active cars: ${stats.active}`);
    console.log(`  Inactive cars: ${stats.inactive}`);
    
    console.log('\nMigration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('✗ Migration failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

// Run the migration
activateCars();



