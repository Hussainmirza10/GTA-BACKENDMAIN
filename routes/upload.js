const express = require('express');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { uploadSingle, uploadMultiple, USE_S3 } = require('../middleware/upload');

const router = express.Router();

// @route   POST /api/upload/image
// @desc    Upload a single image (to S3 or local)
// @access  Private (optional)
router.post('/image', optionalAuth, uploadSingle('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    // Get URL - S3 URL if using S3, otherwise local path
    const imageUrl = USE_S3 && req.file.location 
      ? req.file.location 
      : `/uploads/${req.file.path.split('uploads/')[1]}`;

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: imageUrl,
        filename: req.file.filename || req.file.originalname,
        size: req.file.size,
        storage: USE_S3 ? 's3' : 'local',
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/upload/images
// @desc    Upload multiple images (to S3 or local)
// @access  Private (optional)
router.post('/images', optionalAuth, uploadMultiple('images', 10), async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded',
      });
    }

    const images = req.files.map(file => ({
      url: USE_S3 && file.location 
        ? file.location 
        : `/uploads/${file.path.split('uploads/')[1]}`,
      filename: file.filename || file.originalname,
      size: file.size,
      storage: USE_S3 ? 's3' : 'local',
    }));

    res.json({
      success: true,
      message: 'Images uploaded successfully',
      data: {
        images,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

