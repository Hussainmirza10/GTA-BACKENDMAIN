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

const migrationFile = path.join(__dirname, '../migrations/add_services_table.sql');

async function runMigration() {
  try {
    const sql = fs.readFileSync(migrationFile, 'utf8');
    await pool.query(sql);
    console.log('✅ Services table created successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error running migration:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();



