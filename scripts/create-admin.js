/**
 * Script to create default admin user
 * Run with: node scripts/create-admin.js
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');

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
const ADMIN_NAME = 'Admin User';
const ADMIN_ROLE = 'superadmin';

async function createAdmin() {
  try {
    console.log('🔐 Creating admin user...');
    
    // Check if admin already exists
    const checkResult = await pool.query(
      'SELECT id, email, role FROM users WHERE email = $1',
      [ADMIN_EMAIL.toLowerCase()]
    );

    if (checkResult.rows.length > 0) {
      console.log('⚠️  Admin user already exists:');
      console.log('   Email:', checkResult.rows[0].email);
      console.log('   Role:', checkResult.rows[0].role);
      console.log('   ID:', checkResult.rows[0].id);
      
      // Ask if user wants to reset password
      const readline = require('readline').createInterface({
        input: process.stdin,
        output: process.stdout
      });
      
      return new Promise((resolve) => {
        readline.question('Do you want to reset the password? (y/n): ', async (answer) => {
          if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
            // Hash password
            const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
            
            // Update password
            await pool.query(
              `UPDATE users 
               SET password = $1, 
                   role = $2, 
                   is_verified = TRUE, 
                   is_active = TRUE,
                   updated_at = CURRENT_TIMESTAMP
               WHERE email = $3`,
              [hashedPassword, ADMIN_ROLE, ADMIN_EMAIL.toLowerCase()]
            );
            
            console.log('✅ Admin password reset successfully!');
            console.log('   Email:', ADMIN_EMAIL);
            console.log('   Password:', ADMIN_PASSWORD);
            console.log('   Role:', ADMIN_ROLE);
          } else {
            console.log('ℹ️  No changes made.');
          }
          readline.close();
          await pool.end();
          resolve();
        });
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

    // Create admin user
    const userId = uuidv4();
    const result = await pool.query(
      `INSERT INTO users (id, email, password, name, role, is_verified, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, email, name, role, is_verified, is_active`,
      [
        userId,
        ADMIN_EMAIL.toLowerCase(),
        hashedPassword,
        ADMIN_NAME,
        ADMIN_ROLE,
        true, // is_verified
        true, // is_active
      ]
    );

    const user = result.rows[0];
    
    console.log('✅ Admin user created successfully!');
    console.log('');
    console.log('📋 Admin Credentials:');
    console.log('   Email:', user.email);
    console.log('   Password:', ADMIN_PASSWORD);
    console.log('   Role:', user.role);
    console.log('   ID:', user.id);
    console.log('');
    console.log('⚠️  IMPORTANT: Change the password after first login!');
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    await pool.end();
    process.exit(1);
  }
}

// Run the script
createAdmin();


