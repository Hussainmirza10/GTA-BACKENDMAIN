/**
 * Image URL Helper for Cars
 * Ensures image URLs are properly formatted (S3 URLs or local paths)
 */

/**
 * Normalize car image URLs - ensure they're complete URLs
 * @param {Array|string} images - Array of image URLs or JSON string
 * @returns {Array} - Array of normalized image URLs
 */
const normalizeCarImages = (images) => {
  if (!images) return [];

  // Parse if string
  let imageArray = images;
  if (typeof images === 'string') {
    try {
      imageArray = JSON.parse(images);
    } catch (e) {
      // If not valid JSON, treat as single URL
      return [images].filter(Boolean);
    }
  }

  // Ensure it's an array
  if (!Array.isArray(imageArray)) {
    return [imageArray].filter(Boolean);
  }

  // Return URLs as-is (they should already be S3 URLs or local paths)
  // S3 URLs are already complete: https://bucket.s3.region.amazonaws.com/path
  // Local paths are relative: /uploads/cars/image.jpg
  return imageArray.filter(Boolean);
};

/**
 * Check if URL is an S3 URL
 * @param {string} url - Image URL
 * @returns {boolean} - True if S3 URL
 */
const isS3Url = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url.includes('s3.amazonaws.com') || url.includes('amazonaws.com') || url.startsWith('https://');
};

/**
 * Get image URL - return as-is (already complete)
 * @param {string} imageUrl - Image URL
 * @returns {string} - Image URL
 */
const getImageUrl = (imageUrl) => {
  if (!imageUrl) return null;
  
  // If already a full URL (S3 or other), return as-is
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }
  
  // If local path, return as-is (frontend will handle base URL)
  return imageUrl;
};

module.exports = {
  normalizeCarImages,
  isS3Url,
  getImageUrl,
};

