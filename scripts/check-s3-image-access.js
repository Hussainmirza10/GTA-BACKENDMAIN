/**
 * Script to check if S3 images are accessible
 * Run: node scripts/check-s3-image-access.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const https = require('https');
const { query } = require('../config/database');

async function checkImageAccess(imageUrl) {
  return new Promise((resolve) => {
    https.get(imageUrl, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve({ success: true, statusCode: 200, contentType: res.headers['content-type'] });
        } else {
          resolve({ success: false, statusCode: res.statusCode, data: data.substring(0, 500) });
        }
      });
    }).on('error', (err) => {
      resolve({ success: false, error: err.message });
    });
  });
}

async function checkCarImages() {
  try {
    console.log('🔍 Checking S3 image access...\n');

    // Get a car with images
    const result = await query(`
      SELECT id, make, model, images 
      FROM cars 
      WHERE images IS NOT NULL 
      AND jsonb_array_length(images::jsonb) > 0
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      console.log('❌ No cars with images found');
      return;
    }

    const car = result.rows[0];
    let images = [];
    
    try {
      images = typeof car.images === 'string' ? JSON.parse(car.images) : car.images;
    } catch (e) {
      console.log('❌ Failed to parse images');
      return;
    }

    console.log(`📸 Testing images for car: ${car.make} ${car.model} (ID: ${car.id})\n`);

    for (let i = 0; i < Math.min(images.length, 3); i++) {
      const imageUrl = images[i];
      console.log(`Testing image ${i + 1}: ${imageUrl.substring(0, 100)}...`);
      
      const result = await checkImageAccess(imageUrl);
      
      if (result.success) {
        console.log(`   ✅ SUCCESS - Status: ${result.statusCode}, Content-Type: ${result.contentType}`);
      } else {
        console.log(`   ❌ FAILED - Status: ${result.statusCode || 'Error'}`);
        if (result.data) {
          console.log(`   Response: ${result.data}`);
        }
        if (result.error) {
          console.log(`   Error: ${result.error}`);
        }
        
        if (result.statusCode === 403) {
          console.log(`   ⚠️  Access Denied - S3 bucket needs public read access!`);
          console.log(`   📝 See: backend/S3_PUBLIC_ACCESS_FIX.md`);
        }
      }
      console.log('');
    }

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

checkCarImages();

