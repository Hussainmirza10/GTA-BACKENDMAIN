const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
require('dotenv').config();

// AWS S3 upload utility
const { uploadToS3, getContentType, getUploadFolder } = require('../utils/s3Upload');

// Check if S3 is enabled
const USE_S3 = process.env.USE_S3 === 'true' || (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);

// Log S3 status on startup
if (USE_S3) {
  console.log('✅ S3 uploads are ENABLED');
  console.log(`   Region: ${process.env.AWS_REGION || 'eu-north-1'}`);
  console.log(`   Bucket: ${process.env.AWS_S3_BUCKET_NAME || 'gta-autos-uploads'}`);
} else {
  console.warn('⚠️  S3 uploads are DISABLED - using local storage');
  console.warn('   To enable S3, set USE_S3=true and AWS credentials in .env');
}

// Ensure upload directory exists (for local fallback)
const uploadDir = process.env.UPLOAD_DIR || './uploads';

// Create upload subdirectories
const createUploadDirs = async () => {
  const dirs = [
    uploadDir,
    path.join(uploadDir, 'cars'),
    path.join(uploadDir, 'products'),
    path.join(uploadDir, 'blogs'),
    path.join(uploadDir, 'forum'),
    path.join(uploadDir, 'profile'),
    path.join(uploadDir, 'general'),
  ];

  for (const dir of dirs) {
    try {
      await fs.mkdir(dir, { recursive: true });
    } catch (error) {
      console.error(`Error creating directory ${dir}:`, error);
    }
  }
};

createUploadDirs();

// Configure storage - use memory storage for S3, disk storage for local
const storage = USE_S3 
  ? multer.memoryStorage() // Store in memory for S3 upload
  : multer.diskStorage({
      destination: (req, file, cb) => {
        let uploadPath = path.join(uploadDir, 'general');
        
        // Determine upload path based on route
        const routePath = req.route?.path || '';
        const urlPath = req.url || req.originalUrl || '';
        
        if (routePath.includes('/car') || urlPath.includes('/car')) {
          uploadPath = path.join(uploadDir, 'cars');
        } else if (routePath.includes('/product') || urlPath.includes('/product')) {
          uploadPath = path.join(uploadDir, 'products');
        } else if (routePath.includes('/blog') || urlPath.includes('/blog')) {
          uploadPath = path.join(uploadDir, 'blogs');
        } else if (routePath.includes('/forum') || urlPath.includes('/forum')) {
          uploadPath = path.join(uploadDir, 'forum');
        } else if (routePath.includes('/profile') || urlPath.includes('/profile')) {
          uploadPath = path.join(uploadDir, 'profile');
        }
        
        cb(null, uploadPath);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext).replace(/\s+/g, '-');
        const filename = `${name}-${uniqueSuffix}${ext}`;
        cb(null, filename);
      },
    });

// File filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = process.env.ALLOWED_IMAGE_TYPES?.split(',') || ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const ext = path.extname(file.originalname).toLowerCase().substring(1);
  
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`), false);
  }
};

// Configure multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880'), // 5MB default
  },
});

// Upload handlers with S3 support
const uploadSingle = (fieldName = 'image') => {
  const multerMiddleware = upload.single(fieldName);
  
  return async (req, res, next) => {
    await multerMiddleware(req, res, async (err) => {
      if (err) return next(err);
      
      if (USE_S3 && req.file) {
        try {
          // Upload to S3
          const category = req.query?.category || req.body?.category || req.body?.carCategory || req.headers['x-car-category'] || 'sale';
          const folder = getUploadFolder(req, null, category);
          const contentType = getContentType(req.file.originalname);
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = path.extname(req.file.originalname);
          const name = path.basename(req.file.originalname, ext).replace(/\s+/g, '-');
          const fileName = `${name}-${uniqueSuffix}${ext}`;
          
          const s3Url = await uploadToS3(req.file.buffer, fileName, folder, contentType);
          
          // Attach S3 URL to file object
          req.file.location = s3Url;
          req.file.s3Key = `${folder}/${fileName}`;
        } catch (error) {
          return next(error);
        }
      }
      
      next();
    });
  };
};

const uploadMultiple = (fieldName = 'images', maxCount = 10) => {
  const multerMiddleware = upload.array(fieldName, maxCount);
  
  return async (req, res, next) => {
    await multerMiddleware(req, res, async (err) => {
      if (err) return next(err);
      
      if (USE_S3 && req.files && req.files.length > 0) {
        try {
          // Get category from query, body, or headers for car uploads
          const category = req.query?.category || req.body?.category || req.body?.carCategory || req.headers['x-car-category'] || 'sale';
          const folder = getUploadFolder(req, null, category);
          
          // Upload all files to S3
          for (let i = 0; i < req.files.length; i++) {
            const file = req.files[i];
            const contentType = getContentType(file.originalname);
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9) + '-' + i;
            const ext = path.extname(file.originalname);
            const name = path.basename(file.originalname, ext).replace(/\s+/g, '-');
            const fileName = `${name}-${uniqueSuffix}${ext}`;
            
            if (!file.buffer) {
              throw new Error(`File buffer is missing for ${file.originalname}. Make sure multer is using memoryStorage when S3 is enabled.`);
            }
            
            const s3Url = await uploadToS3(file.buffer, fileName, folder, contentType);
            
            // Attach S3 URL to file object
            file.location = s3Url;
            file.s3Key = `${folder}/${fileName}`;
          }
        } catch (error) {
          return next(error);
        }
      }
      
      next();
    });
  };
};

const uploadFields = (fields) => upload.fields(fields);

module.exports = {
  upload,
  uploadSingle,
  uploadMultiple,
  uploadFields,
  uploadDir,
  USE_S3,
};

