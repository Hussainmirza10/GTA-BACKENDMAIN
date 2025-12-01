/**
 * Image URL Helper
 * Ensures image URLs are properly formatted for storage in database
 */

/**
 * Normalize image URL - convert local paths to full URLs or keep S3 URLs
 * @param {string} imageUrl - Image URL or path
 * @param {string} baseUrl - Base URL for local uploads (optional)
 * @returns {string} - Normalized URL
 */
const normalizeImageUrl = (imageUrl, baseUrl = null) => {
  if (!imageUrl) return null;

  // If already a full URL (http/https), return as is
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }

  // If S3 URL (starts with bucket name or s3.amazonaws.com), ensure it's full URL
  if (imageUrl.includes('s3.amazonaws.com') || imageUrl.includes('amazonaws.com')) {
    // Already a full S3 URL
    return imageUrl;
  }

  // If local path, convert to full URL if baseUrl provided
  if (imageUrl.startsWith('/uploads/') || imageUrl.startsWith('uploads/')) {
    if (baseUrl) {
      return `${baseUrl}${imageUrl.startsWith('/') ? imageUrl : '/' + imageUrl}`;
    }
    // Return as relative path if no baseUrl
    return imageUrl.startsWith('/') ? imageUrl : '/' + imageUrl;
  }

  // Return as is if can't determine
  return imageUrl;
};

/**
 * Normalize array of image URLs
 * @param {Array|string} images - Array of image URLs or JSON string
 * @param {string} baseUrl - Base URL for local uploads (optional)
 * @returns {Array} - Array of normalized URLs
 */
const normalizeImageArray = (images, baseUrl = null) => {
  if (!images) return [];

  // Parse if string
  let imageArray = images;
  if (typeof images === 'string') {
    try {
      imageArray = JSON.parse(images);
    } catch (e) {
      // If not valid JSON, treat as single URL
      return [normalizeImageUrl(images, baseUrl)].filter(Boolean);
    }
  }

  // Ensure it's an array
  if (!Array.isArray(imageArray)) {
    return [normalizeImageUrl(imageArray, baseUrl)].filter(Boolean);
  }

  // Normalize each URL
  return imageArray
    .map(url => normalizeImageUrl(url, baseUrl))
    .filter(Boolean); // Remove null/undefined
};

/**
 * Extract S3 key from S3 URL
 * @param {string} s3Url - Full S3 URL
 * @returns {string|null} - S3 key or null
 */
const extractS3Key = (s3Url) => {
  if (!s3Url) return null;

  try {
    const url = new URL(s3Url);
    // Remove leading slash from pathname
    return url.pathname.substring(1);
  } catch (e) {
    // If not a valid URL, try to extract key manually
    if (s3Url.includes('.s3.') || s3Url.includes('amazonaws.com')) {
      const parts = s3Url.split('.amazonaws.com/');
      if (parts.length > 1) {
        return parts[1].split('?')[0]; // Remove query params
      }
    }
    return null;
  }
};

module.exports = {
  normalizeImageUrl,
  normalizeImageArray,
  extractS3Key,
};

