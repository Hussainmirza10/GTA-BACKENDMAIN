const { S3Client } = require('@aws-sdk/client-s3');
require('dotenv').config();

// Validate AWS credentials
if (process.env.USE_S3 === 'true' || process.env.AWS_ACCESS_KEY_ID) {
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.warn('⚠️  AWS credentials not found. S3 uploads will be disabled.');
  }
}

// Initialize S3 client (only if credentials are provided)
let s3Client = null;
if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
  try {
    s3Client = new S3Client({
      region: process.env.AWS_REGION || 'eu-north-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
    console.log('✅ AWS S3 client initialized successfully');
    console.log(`   Region: ${process.env.AWS_REGION || 'eu-north-1'}`);
    console.log(`   Bucket: ${process.env.AWS_S3_BUCKET_NAME || 'gta-autos-uploads'}`);
  } catch (error) {
    console.error('❌ Error initializing S3 client:', error.message);
  }
}

// S3 bucket configuration
const bucketName = process.env.AWS_S3_BUCKET_NAME || 'garagetunedautos-pictures';
const region = process.env.AWS_REGION || 'eu-north-1';

const S3_CONFIG = {
  bucketName,
  region,
  // Base URL for public access - ensure no spaces
  baseUrl: (process.env.AWS_S3_BASE_URL || `https://${bucketName}.s3.${region}.amazonaws.com`).replace(/\s+/g, ''),
};


module.exports = {
  s3Client,
  S3_CONFIG,
};

