/**
 * Image URL Normalizer
 * Ensures image URLs are properly formatted and accessible
 */

/**
 * Normalize image URLs - remove spaces, ensure proper format
 * @param {string|Array} images - Single URL, array of URLs, or JSON string
 * @returns {Array} - Array of normalized URLs
 */
const normalizeImageUrls = (images) => {
  if (!images) return [];

  // Parse if string
  let imageArray = images;
  if (typeof images === 'string') {
    try {
      imageArray = JSON.parse(images);
    } catch (e) {
      // If not valid JSON, treat as single URL
      return [normalizeSingleUrl(images)].filter(Boolean);
    }
  }

  // Handle PostgreSQL JSONB objects (they might be objects, not arrays)
  if (imageArray && typeof imageArray === 'object' && !Array.isArray(imageArray)) {
    // If it's an object, try to extract array from it
    if (imageArray.data && Array.isArray(imageArray.data)) {
      imageArray = imageArray.data;
    } else {
      // Convert object to array
      imageArray = Object.values(imageArray);
    }
  }

  // Ensure it's an array
  if (!Array.isArray(imageArray)) {
    return [normalizeSingleUrl(imageArray)].filter(Boolean);
  }

  // Normalize each URL
  return imageArray
    .map(url => normalizeSingleUrl(url))
    .filter(Boolean); // Remove null/undefined/empty
};

/**
 * Normalize a single image URL
 * @param {string} url - Image URL
 * @returns {string|null} - Normalized URL or null
 */
const normalizeSingleUrl = (url) => {
  if (!url || typeof url !== 'string') return null;

  // Store original for logging
  const original = url;

  // Remove leading/trailing whitespace
  url = url.trim();

  // Remove ALL spaces from URLs (common issue with S3 URLs)
  url = url.replace(/\s+/g, '');

  // Fix common S3 URL issues after removing spaces
  url = url.replace(/\.s3\./g, '.s3.');

  // If it looks like it's missing the 'h' in 'https', fix it
  if (url.startsWith('ttps://')) {
    url = 'h' + url;
  }

  // For S3 URLs, ensure special characters in the path are properly encoded
  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const urlObj = new URL(url);
      // Decode first to handle double-encoding, then re-encode properly
      const decodedPath = decodeURIComponent(urlObj.pathname);
      // Encode the path part, but keep slashes as-is
      const pathParts = decodedPath.split('/').map(part => {
        // Don't encode empty parts or folder names (sale-cars, rent-cars)
        if (!part || part === 'sale-cars' || part === 'rent-cars') return part;
        // Encode the filename part (may contain parentheses, spaces, etc.)
        return encodeURIComponent(part);
      });
      const encodedPath = pathParts.join('/');
      
      // Reconstruct URL
      url = `${urlObj.protocol}//${urlObj.host}${encodedPath}${urlObj.search}${urlObj.hash}`;
    } catch (e) {
      // If URL parsing fails, try basic encoding
      console.warn('Failed to parse URL for encoding:', url);
    }
  }

  // Log if URL was changed
  if (original !== url && original.includes(' ')) {
    console.log(`🔧 [URL Normalizer] Fixed URL: "${original.substring(0, 80)}..." -> "${url.substring(0, 80)}..."`);
  }

  // If it's already a full URL (http/https), return as-is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // If it's a local path, return as-is (frontend will handle base URL)
  if (url.startsWith('/uploads/') || url.startsWith('uploads/')) {
    return url.startsWith('/') ? url : '/' + url;
  }

  // Return as-is if can't determine
  return url;
};

/**
 * Check if URL is an S3 URL
 * @param {string} url - Image URL
 * @returns {boolean} - True if S3 URL
 */
const isS3Url = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url.includes('s3.amazonaws.com') || 
         url.includes('amazonaws.com') || 
         url.match(/https?:\/\/[^\/]+\.s3\.[^\/]+\.amazonaws\.com/);
};

/**
 * Check if URL is a local path
 * @param {string} url - Image URL
 * @returns {boolean} - True if local path
 */
const isLocalPath = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url.startsWith('/uploads/') || url.startsWith('uploads/');
};

module.exports = {
  normalizeImageUrls,
  normalizeSingleUrl,
  isS3Url,
  isLocalPath,
};

