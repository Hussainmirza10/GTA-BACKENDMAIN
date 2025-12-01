const { PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { s3Client, S3_CONFIG } = require('../config/s3');
const path = require('path');

// Check if S3 is available
if (!s3Client) {
  console.warn('⚠️  S3 client not initialized. S3 uploads will fail. Check AWS credentials in .env');
}

/**
 * Upload file to S3
 * @param {Buffer} fileBuffer - File buffer
 * @param {string} fileName - File name
 * @param {string} folder - Folder path in S3 (e.g., 'cars', 'products', 'blogs')
 * @param {string} contentType - MIME type (e.g., 'image/jpeg', 'image/png')
 * @returns {Promise<string>} - Public URL of uploaded file
 */
const uploadToS3 = async (fileBuffer, fileName, folder = 'general', contentType = 'image/jpeg') => {
  if (!s3Client) {
    throw new Error('S3 client not initialized. Please check AWS credentials in .env file');
  }

  try {
    // Determine S3 key (path)
    // Note: S3 keys can contain special characters, but URLs need encoding
    // We'll store the key as-is (with parentheses, etc.) and encode in the URL
    const s3Key = `${folder}/${fileName}`;

    console.log(`📤 Uploading to S3: folder=${folder}, fileName=${fileName}, s3Key=${s3Key}`);

    // Upload to S3
    // Note: We're using bucket policy for public access (recommended by AWS)
    // But if bucket policy isn't working, you may need to set ACL='public-read'
    // However, ACL is deprecated and bucket policy is preferred
    const command = new PutObjectCommand({
      Bucket: S3_CONFIG.bucketName,
      Key: s3Key,
      Body: fileBuffer,
      ContentType: contentType,
      // ACL is deprecated, but if bucket policy doesn't work, uncomment this:
      // ACL: 'public-read',
      // Note: If your bucket has "Bucket owner enforced" mode, ACLs are disabled
      // and you MUST use bucket policy for public access
    });

    await s3Client.send(command);

    // Return public URL
    const baseUrl = S3_CONFIG.baseUrl.replace(/\s+/g, '');
    const publicUrl = `${baseUrl}/${s3Key}`;
    console.log(`   Final URL: ${publicUrl}`);
    
    return publicUrl;
  } catch (error) {
    console.error('Error uploading to S3:', error);
    throw new Error(`Failed to upload file to S3: ${error.message}`);
  }
};

/**
 * Delete file from S3
 * @param {string} fileUrl - Full S3 URL or S3 key
 * @returns {Promise<boolean>} - Success status
 */
const deleteFromS3 = async (fileUrl) => {
  if (!s3Client) {
    throw new Error('S3 client not initialized. Please check AWS credentials in .env file');
  }

  try {
    // Extract S3 key from URL
    let s3Key = fileUrl;
    if (fileUrl.includes(S3_CONFIG.baseUrl)) {
      s3Key = fileUrl.replace(`${S3_CONFIG.baseUrl}/`, '');
    }

    const command = new DeleteObjectCommand({
      Bucket: S3_CONFIG.bucketName,
      Key: s3Key,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error('Error deleting from S3:', error);
    throw new Error(`Failed to delete file from S3: ${error.message}`);
  }
};

/**
 * Get content type from file extension
 * @param {string} filename - File name
 * @returns {string} - MIME type
 */
const getContentType = (filename) => {
  const ext = path.extname(filename).toLowerCase();
  const contentTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  };
  return contentTypes[ext] || 'image/jpeg';
};

/**
 * Determine folder based on route or type
 * @param {Object} req - Express request object
 * @param {string} type - Upload type (optional)
 * @param {string} category - Car category: 'sale' or 'rent' (optional)
 * @returns {string} - Folder name
 */
const getUploadFolder = (req, type = null, category = null) => {
  if (type) {
    return type.toLowerCase();
  }

  // For car uploads, check category to use sale-cars or rent-cars
  const routePath = req.route?.path || '';
  const urlPath = req.url || req.originalUrl || '';
  
  // Check for car routes
  if (routePath.includes('/car') || urlPath.includes('/car') || urlPath.includes('/uploadcarimages')) {
    const carCategory = category || req.query?.category || req.body?.category || req.body?.carCategory;
    
    if (carCategory === 'rent') {
      return 'rent-cars';
    } else if (carCategory === 'sale') {
      return 'sale-cars';
    }
    return 'sale-cars';
  }
  
  // Check for product routes
  if (routePath.includes('/product') || urlPath.includes('/product')) {
    return 'products';
  }
  
  // Check for other routes
  if (routePath.includes('/blog') || urlPath.includes('/blog')) {
    return 'blogs';
  }
  if (routePath.includes('/forum') || urlPath.includes('/forum')) {
    return 'forum';
  }
  if (routePath.includes('/profile') || urlPath.includes('/profile')) {
    return 'profile';
  }
  
  return 'general';
};

module.exports = {
  uploadToS3,
  deleteFromS3,
  getContentType,
  getUploadFolder,
};

