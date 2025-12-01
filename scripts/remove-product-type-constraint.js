const { query } = require('../config/database');

async function removeProductTypeConstraint() {
  try {
    console.log('Removing product_type CHECK constraint...');
    
    // First, find the constraint name
    const constraintResult = await query(`
      SELECT conname 
      FROM pg_constraint 
      WHERE conrelid = 'products'::regclass 
        AND contype = 'c' 
        AND conname LIKE '%product_type%';
    `);
    
    if (constraintResult.rows.length > 0) {
      const constraintName = constraintResult.rows[0].conname;
      console.log(`Found constraint: ${constraintName}`);
      
      // Drop the constraint
      await query(`ALTER TABLE products DROP CONSTRAINT IF EXISTS ${constraintName};`);
      console.log(`✓ Dropped constraint: ${constraintName}`);
    } else {
      console.log('No product_type constraint found (may have already been removed)');
    }
    
    // Also make sure the column is nullable and doesn't have any restrictions
    await query(`ALTER TABLE products ALTER COLUMN product_type DROP NOT NULL;`);
    console.log('✓ Product_type column is now nullable');
    
    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('✗ Migration failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

// Run the migration
removeProductTypeConstraint();



