/**
 * Script to fix image URLs with spaces in the database
 * Run: node scripts/fix-image-urls-spaces.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const { query } = require('../config/database');
const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

async function fixImageUrls() {
  try {
    console.log('🔍 Finding cars with image URLs containing spaces...');

    // Get all cars
    const result = await query('SELECT id, images FROM cars WHERE images IS NOT NULL');

    console.log(`📊 Found ${result.rows.length} cars with images`);

    let fixedCount = 0;
    let unchangedCount = 0;

    for (const car of result.rows) {
      try {
        // Parse images
        let images = car.images;
        if (typeof images === 'string') {
          try {
            images = JSON.parse(images);
          } catch (e) {
            continue; // Skip if can't parse
          }
        }

        if (!Array.isArray(images)) {
          continue; // Skip if not an array
        }

        // Check if any URL has spaces
        const hasSpaces = images.some(url => typeof url === 'string' && url.includes(' '));

        if (hasSpaces) {
          // Normalize URLs
          const normalizedImages = normalizeImageUrls(images);

          // Update database
          await query(
            'UPDATE cars SET images = $1 WHERE id = $2',
            [JSON.stringify(normalizedImages), car.id]
          );

          console.log(`✅ Fixed car ${car.id}:`);
          console.log(`   Before: ${images[0]?.substring(0, 80)}...`);
          console.log(`   After:  ${normalizedImages[0]?.substring(0, 80)}...`);

          fixedCount++;
        } else {
          unchangedCount++;
        }
      } catch (error) {
        console.error(`❌ Error processing car ${car.id}:`, error.message);
      }
    }

    console.log('\n📊 Summary:');
    console.log(`   ✅ Fixed: ${fixedCount} cars`);
    console.log(`   ⏭️  Unchanged: ${unchangedCount} cars`);
    console.log(`   📦 Total: ${result.rows.length} cars`);

    if (fixedCount > 0) {
      console.log('\n✅ All image URLs have been normalized!');
    } else {
      console.log('\n✅ No URLs with spaces found - all URLs are clean!');
    }
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

fixImageUrls();

