const { Pool } = require('pg');
require('dotenv').config();

async function testConnections() {
  console.log('🔍 Testing Connections...\n');
  
  // Test 1: Database Connection
  console.log('1️⃣ Testing Database Connection...');
  
  // Support both DATABASE_URL (preferred) and individual connection parameters
  let poolConfig;
  if (process.env.DATABASE_URL) {
    poolConfig = {
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
      ssl: process.env.DATABASE_URL.includes('render.com') ? { rejectUnauthorized: false } : false,
    };
  } else {
    poolConfig = {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'GTA',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'Ramis_mirza_1',
      connectionTimeoutMillis: 5000,
    };
  }
  
  const pool = new Pool(poolConfig);

  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    console.log('✅ Database Connection: SUCCESS');
    console.log('   Database Time:', result.rows[0].now);
    client.release();
  } catch (error) {
    console.log('❌ Database Connection: FAILED');
    console.log('   Error:', error.message);
    console.log('   Code:', error.code);
    if (error.code === 'ECONNREFUSED') {
      console.log('   → PostgreSQL is not running or not accessible');
    } else if (error.code === '28P01') {
      console.log('   → Authentication failed - check username/password');
    } else if (error.code === '3D000') {
      console.log('   → Database does not exist - check DB_NAME');
    }
  }

  // Test 2: Backend Server
  console.log('\n2️⃣ Testing Backend Server...');
  try {
    const http = require('http');
    const response = await new Promise((resolve, reject) => {
      const req = http.get('http://localhost:5000/health', (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, data }));
      });
      req.on('error', reject);
      req.setTimeout(5000, () => reject(new Error('Timeout')));
    });
    
    if (response.status === 200) {
      console.log('✅ Backend Server: SUCCESS');
      console.log('   Response:', response.data);
    } else {
      console.log('❌ Backend Server: FAILED');
      console.log('   Status:', response.status);
    }
  } catch (error) {
    console.log('❌ Backend Server: FAILED');
    console.log('   Error:', error.message);
    console.log('   → Backend is not running on port 5000');
  }

  // Test 3: Frontend Server
  console.log('\n3️⃣ Testing Frontend Server...');
  try {
    const http = require('http');
    const response = await new Promise((resolve, reject) => {
      const req = http.get('http://localhost:3000', (res) => {
        resolve({ status: res.statusCode });
      });
      req.on('error', reject);
      req.setTimeout(5000, () => reject(new Error('Timeout')));
    });
    
    if (response.status === 200) {
      console.log('✅ Frontend Server: SUCCESS');
    } else {
      console.log('❌ Frontend Server: FAILED');
      console.log('   Status:', response.status);
    }
  } catch (error) {
    console.log('❌ Frontend Server: FAILED');
    console.log('   Error:', error.message);
    console.log('   → Frontend is not running on port 3000');
  }

  // Display Configuration
  console.log('\n📋 Current Configuration:');
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    console.log('   DATABASE_URL:', `${url.protocol}//${url.username}:***@${url.host}${url.pathname}`);
  } else {
    console.log('   DB_HOST:', process.env.DB_HOST || 'localhost');
    console.log('   DB_PORT:', process.env.DB_PORT || 5432);
    console.log('   DB_NAME:', process.env.DB_NAME || 'GTA');
    console.log('   DB_USER:', process.env.DB_USER || 'postgres');
    console.log('   DB_PASSWORD:', process.env.DB_PASSWORD ? '***' : 'not set');
  }
  console.log('   BACKEND_PORT:', process.env.PORT || 5000);
  console.log('   FRONTEND_URL:', process.env.FRONTEND_URL || 'http://localhost:3000');

  await pool.end();
  console.log('\n✅ Connection tests completed!');
}

testConnections().catch(console.error);

