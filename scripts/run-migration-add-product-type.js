require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Support both DATABASE_URL (preferred) and individual connection parameters
let poolConfig;
if (process.env.DATABASE_URL) {
  poolConfig = {
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes('render.com') ? { rejectUnauthorized: false } : false,
  };
} else {
  poolConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'GTA',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'hussain@123',
  };
}

const pool = new Pool(poolConfig);

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log('🔄 Running migration: add_product_type...');
    
    const migrationSQL = fs.readFileSync(
      path.join(__dirname, '../migrations/add_product_type.sql'),
      'utf8'
    );
    
    await client.query('BEGIN');
    await client.query(migrationSQL);
    await client.query('COMMIT');
    
    console.log('✅ Migration completed successfully!');
    console.log('   Added product_type column to products table');
    console.log('   Valid values: Chemicals, LEDS, Wheels, Comics');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();



