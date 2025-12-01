/**
 * Script to reset admin user password
 * Run with: node scripts/reset-admin-password.js
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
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

const ADMIN_EMAIL = 'admin@gtautos.com';
const ADMIN_PASSWORD = 'Admin@123';
const ADMIN_ROLE = 'superadmin';

async function resetAdminPassword() {
  try {
    console.log('🔐 Resetting admin password...');
    
    // Hash password
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
    
    // Update admin user
    const result = await pool.query(
      `UPDATE users 
       SET password = $1, 
           role = $2, 
           is_verified = TRUE, 
           is_active = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE email = $3
       RETURNING id, email, name, role, is_verified, is_active`,
      [hashedPassword, ADMIN_ROLE, ADMIN_EMAIL.toLowerCase()]
    );

    if (result.rows.length === 0) {
      console.log('❌ Admin user not found with email:', ADMIN_EMAIL);
      await pool.end();
      process.exit(1);
    }

    const user = result.rows[0];
    
    console.log('✅ Admin password reset successfully!');
    console.log('');
    console.log('📋 Admin Credentials:');
    console.log('   Email:', user.email);
    console.log('   Password:', ADMIN_PASSWORD);
    console.log('   Role:', user.role);
    console.log('   Verified:', user.is_verified);
    console.log('   Active:', user.is_active);
    console.log('   ID:', user.id);
    console.log('');
    console.log('✅ You can now login with these credentials!');
    console.log('⚠️  IMPORTANT: Change the password after first login!');
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error resetting admin password:', error);
    await pool.end();
    process.exit(1);
  }
}

// Run the script
resetAdminPassword();


