require('dotenv').config();
const { Pool } = require('pg');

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

async function checkUser() {
  try {
    const result = await pool.query(
      'SELECT id, email, name, role, is_active, is_verified FROM users WHERE id = $1',
      ['1b9212dc-2c2a-4950-98a1-2f551d59617d']
    );
    
    if (result.rows.length === 0) {
      console.log('❌ User not found');
    } else {
      const user = result.rows[0];
      console.log('✅ User found:');
      console.log('   ID:', user.id);
      console.log('   Email:', user.email);
      console.log('   Name:', user.name);
      console.log('   Role:', user.role);
      console.log('   Active:', user.is_active);
      console.log('   Verified:', user.is_verified);
      
      if (user.role !== 'admin' && user.role !== 'superadmin') {
        console.log('\n⚠️  WARNING: User role is not admin or superadmin!');
        console.log('   Current role:', user.role);
        console.log('   Updating to superadmin...');
        
        await pool.query(
          'UPDATE users SET role = $1 WHERE id = $2',
          ['superadmin', user.id]
        );
        
        console.log('✅ Role updated to superadmin!');
      }
    }
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await pool.end();
    process.exit(1);
  }
}

checkUser();


