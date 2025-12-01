/**
 * Script to check S3 configuration
 * Run: node CHECK_S3_SETUP.js
 */

require('dotenv').config();

console.log('🔍 Checking S3 Configuration...\n');

const checks = {
  'USE_S3': process.env.USE_S3,
  'AWS_ACCESS_KEY_ID': process.env.AWS_ACCESS_KEY_ID ? 'SET (hidden)' : 'NOT SET',
  'AWS_SECRET_ACCESS_KEY': process.env.AWS_SECRET_ACCESS_KEY ? 'SET (hidden)' : 'NOT SET',
  'AWS_REGION': process.env.AWS_REGION || 'eu-north-1 (default)',
  'AWS_S3_BUCKET_NAME': process.env.AWS_S3_BUCKET_NAME || 'gta-autos-uploads (default)',
  'AWS_S3_BASE_URL': process.env.AWS_S3_BASE_URL || 'auto-generated (default)',
};

console.log('📋 Current Configuration:');
Object.entries(checks).forEach(([key, value]) => {
  const status = value === 'NOT SET' ? '❌' : '✅';
  console.log(`   ${status} ${key}: ${value}`);
});

console.log('\n🔍 S3 Status:');
const USE_S3 = process.env.USE_S3 === 'true' || (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);

if (USE_S3 && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
  console.log('   ✅ S3 is ENABLED and credentials are configured');
  console.log('   ✅ Images will be uploaded to S3');
} else {
  console.log('   ❌ S3 is DISABLED or credentials are missing');
  console.log('   ⚠️  Images will be saved locally');
  console.log('\n📝 To enable S3, add to your .env file:');
  console.log('   USE_S3=true');
  console.log('   AWS_ACCESS_KEY_ID=your_access_key');
  console.log('   AWS_SECRET_ACCESS_KEY=your_secret_key');
  console.log('   AWS_REGION=eu-north-1');
  console.log('   AWS_S3_BUCKET_NAME=your-bucket-name');
}

console.log('\n');

