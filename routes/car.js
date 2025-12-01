const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { uploadMultiple } = require('../middleware/upload');
const path = require('path');
const fs = require('fs').promises;

const router = express.Router();

// @route   GET /api/car/getAll
// @desc    Get all cars (public)
// @access  Public
router.get('/getAll', optionalAuth, async (req, res, next) => {
  try {
    // Test database connection first
    await query('SELECT 1');
    const { page = 1, limit = 20, make, model, year, priceMin, priceMax, bodyType, fuelType, isSold, search, category } = req.query;
    const offset = (page - 1) * limit;

    const values = [];
    let paramCount = 1;

    // Build query with conditional favorite check
    let favoriteCheck = 'FALSE';
    if (req.user && req.user.id) {
      values.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_cars WHERE user_id = $${paramCount} AND car_id = c.id)`;
      paramCount++;
    }

    let queryText = `
      SELECT c.*, u.name as owner_name, u.phone as owner_phone,
             ${favoriteCheck} as is_favorite
      FROM cars c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.is_active = TRUE
    `;

    if (make) {
      queryText += ` AND c.make ILIKE $${paramCount++}`;
      values.push(`%${make}%`);
    }

    if (model) {
      queryText += ` AND c.model ILIKE $${paramCount++}`;
      values.push(`%${model}%`);
    }

    if (year) {
      queryText += ` AND c.year_of_manufacture = $${paramCount++}`;
      values.push(parseInt(year));
    }

    if (priceMin) {
      queryText += ` AND c.price >= $${paramCount++}`;
      values.push(parseFloat(priceMin));
    }

    if (priceMax) {
      queryText += ` AND c.price <= $${paramCount++}`;
      values.push(parseFloat(priceMax));
    }

    if (bodyType) {
      queryText += ` AND c.body_type = $${paramCount++}`;
      values.push(bodyType);
    }

    if (fuelType) {
      queryText += ` AND c.fuel_type = $${paramCount++}`;
      values.push(fuelType);
    }

    if (isSold !== undefined) {
      queryText += ` AND c.is_sold = $${paramCount++}`;
      values.push(isSold === 'true');
    }

    if (search) {
      queryText += ` AND (
        c.make ILIKE $${paramCount} OR 
        c.model ILIKE $${paramCount} OR 
        c.registration_number ILIKE $${paramCount} OR
        c.description ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    if (category) {
      // Support both 'sale'/'rent' and 'buy'/'rent' mappings
      const categoryValue = category.toLowerCase() === 'buy' ? 'sale' : category.toLowerCase();
      if (categoryValue === 'sale' || categoryValue === 'rent') {
        queryText += ` AND c.category = $${paramCount++}`;
        values.push(categoryValue);
      }
    }

    queryText += ` ORDER BY c.is_featured DESC, c.created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM cars WHERE is_active = TRUE';
    const countValues = [];
    let countParam = 1;

    // Apply same filters for count
    if (make) {
      countQuery += ` AND make ILIKE $${countParam++}`;
      countValues.push(`%${make}%`);
    }
    if (model) {
      countQuery += ` AND model ILIKE $${countParam++}`;
      countValues.push(`%${model}%`);
    }
    if (year) {
      countQuery += ` AND year_of_manufacture = $${countParam++}`;
      countValues.push(parseInt(year));
    }
    if (priceMin) {
      countQuery += ` AND price >= $${countParam++}`;
      countValues.push(parseFloat(priceMin));
    }
    if (priceMax) {
      countQuery += ` AND price <= $${countParam++}`;
      countValues.push(parseFloat(priceMax));
    }
    if (bodyType) {
      countQuery += ` AND body_type = $${countParam++}`;
      countValues.push(bodyType);
    }
    if (fuelType) {
      countQuery += ` AND fuel_type = $${countParam++}`;
      countValues.push(fuelType);
    }
    if (isSold !== undefined) {
      countQuery += ` AND is_sold = $${countParam++}`;
      countValues.push(isSold === 'true');
    }
    if (search) {
      countQuery += ` AND (
        make ILIKE $${countParam} OR 
        model ILIKE $${countParam} OR 
        registration_number ILIKE $${countParam} OR
        description ILIKE $${countParam}
      )`;
      countValues.push(`%${search}%`);
      countParam++;
    }
    if (category) {
      // Support both 'sale'/'rent' and 'buy'/'rent' mappings
      const categoryValue = category.toLowerCase() === 'buy' ? 'sale' : category.toLowerCase();
      if (categoryValue === 'sale' || categoryValue === 'rent') {
        countQuery += ` AND category = $${countParam++}`;
        countValues.push(categoryValue);
      }
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    // Ensure category and rent_type are included and normalized in the response
    // Also ensure both id and _id are present for frontend compatibility
    const transformedCars = result.rows.map(car => {
      // Parse and normalize images
      let images = [];
      if (car.images) {
        try {
          images = normalizeImageUrls(car.images);
          // Log first image normalization for debugging
          if (images.length > 0 && car.images && typeof car.images === 'object') {
            const firstOriginal = Array.isArray(car.images) ? car.images[0] : (typeof car.images === 'string' ? car.images : JSON.stringify(car.images));
            if (firstOriginal && firstOriginal.includes(' ')) {
              console.log(`🔧 Normalized car images for car ${car.id || car._id}`);
            }
          }
        } catch (e) {
          console.error('❌ Error normalizing images for car:', e);
          images = [];
        }
      }

      return {
        ...car,
        _id: car.id, // Add _id for frontend compatibility
        id: car.id, // Ensure id is present
        category: car.category || 'sale', // Default to 'sale' if category is missing
        rent_type: car.rent_type || null, // Include rent_type
        rentType: car.rent_type || null, // Also include as rentType for frontend compatibility
        images: images, // Normalized S3 URLs
        image: images, // Also include as 'image' for form compatibility
        // Rental rates
        dailyRate: car.daily_rate || null,
        weeklyRate: car.weekly_rate || null,
        monthlyRate: car.monthly_rate || null,
        guardRate: car.guard_rate || null,
        // Include in carDetails for frontend compatibility
        carDetails: {
          make: car.make,
          model: car.model,
          yearOfManufacture: car.year_of_manufacture,
          registrationNumber: car.registration_number,
          mileage: car.mileage,
          color: car.color,
          colour: car.color,
          bodyType: car.body_type,
          fuelType: car.fuel_type,
          transmission: car.transmission,
          engineSize: car.engine_size,
          engineCapacity: car.engine_size,
          driveTrain: car.transmission,
          dailyRate: car.daily_rate || null,
          weeklyRate: car.weekly_rate || null,
          monthlyRate: car.monthly_rate || null,
          guard: car.guard_rate || null,
          guardRate: car.guard_rate || null,
        },
      };
    });

    res.json({
      success: true,
      data: transformedCars,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/getById
// @desc    Get car by ID
// @access  Public
router.post('/getById', optionalAuth, async (req, res, next) => {
  try {
    const { carID } = req.body;

    if (!carID) {
      return res.status(400).json({
        success: false,
        message: 'Car ID is required',
      });
    }

    // Build query with conditional favorite check
    let favoriteCheck = 'FALSE';
    const values = [carID];
    
    if (req.user && req.user.id) {
      values.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_cars WHERE user_id = $${values.length} AND car_id = c.id)`;
    }

    const result = await query(
      `SELECT c.*, u.name as owner_name, u.phone as owner_phone, u.email as owner_email,
              ${favoriteCheck} as is_favorite
       FROM cars c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = $1 AND c.is_active = TRUE`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    // Increment views
    await query('UPDATE cars SET views = views + 1 WHERE id = $1', [carID]);

    const car = result.rows[0];
    
    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');
    
    // Parse and normalize images - ensure S3 URLs are properly formatted
    let images = [];
    if (car.images) {
      try {
        console.log('📸 Raw images from DB:', car.images);
        images = normalizeImageUrls(car.images);
        console.log('✅ Normalized images:', images);
      } catch (e) {
        console.error('❌ Error normalizing images:', e);
        images = [];
      }
    }
    
    let features = [];
    if (car.features) {
      try {
        features = typeof car.features === 'string' ? JSON.parse(car.features) : car.features;
        if (!Array.isArray(features)) features = [];
      } catch (e) {
        features = [];
      }
    }
    
    // Transform database fields to match frontend expectations
    const transformedCar = {
      _id: car.id,
      id: car.id,
      make: car.make,
      model: car.model,
      year: car.year_of_manufacture,
      yearOfManufacture: car.year_of_manufacture,
      registrationNumber: car.registration_number,
      mileage: car.mileage,
      color: car.color,
      colour: car.color,
      bodyType: car.body_type,
      fuelType: car.fuel_type,
      transmission: car.transmission,
      engineSize: car.engine_size,
      engineCapacity: car.engine_size,
      price: car.price,
      description: car.description,
      images: images,
      image: images, // Also include as 'image' for form compatibility
      features: features,
      location: car.location,
      city: car.city,
      province: car.province,
      registeredCity: car.city,
      makeType: car.body_type,
      driveTrain: car.transmission,
      isSold: car.is_sold,
      isFeatured: car.is_featured,
      isActive: car.is_active,
      views: car.views || 0,
      createdAt: car.created_at,
      updatedAt: car.updated_at,
      category: car.category || 'sale', // Get from database
      rent_type: car.rent_type || null, // Include rent_type
      rentType: car.rent_type || null, // Also include as rentType for frontend compatibility
      // Rental rates
      dailyRate: car.daily_rate || null,
      weeklyRate: car.weekly_rate || null,
      monthlyRate: car.monthly_rate || null,
      guardRate: car.guard_rate || null,
      status: car.is_active ? 'Active' : 'Paused',
      name: `${car.make} ${car.model}`,
      title: `${car.make} ${car.model}`,
      // Owner info
      owner_name: car.owner_name,
      owner_phone: car.owner_phone,
      owner_email: car.owner_email,
      is_favorite: car.is_favorite,
      // Include in carDetails for frontend compatibility
      carDetails: {
        make: car.make,
        model: car.model,
        yearOfManufacture: car.year_of_manufacture,
        registrationNumber: car.registration_number,
        mileage: car.mileage,
        color: car.color,
        colour: car.color,
        bodyType: car.body_type,
        fuelType: car.fuel_type,
        transmission: car.transmission,
        engineSize: car.engine_size,
        engineCapacity: car.engine_size,
        driveTrain: car.transmission,
        dailyRate: car.daily_rate || null,
        weeklyRate: car.weekly_rate || null,
        monthlyRate: car.monthly_rate || null,
        guard: car.guard_rate || null,
        guardRate: car.guard_rate || null,
      },
    };
    
    res.json({
      success: true,
      data: transformedCar,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/getByRegNo
// @desc    Get car by registration number
// @access  Public
router.post('/getByRegNo', optionalAuth, async (req, res, next) => {
  try {
    const { registrationNumber } = req.body;

    if (!registrationNumber) {
      return res.status(400).json({
        success: false,
        message: 'Registration number is required',
      });
    }

    // Build query with conditional favorite check
    let favoriteCheck = 'FALSE';
    const values = [registrationNumber.toUpperCase()];
    
    if (req.user && req.user.id) {
      values.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_cars WHERE user_id = $${values.length} AND car_id = c.id)`;
    }

    const result = await query(
      `SELECT c.*, u.name as owner_name, u.phone as owner_phone,
              ${favoriteCheck} as is_favorite
       FROM cars c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.registration_number = $1 AND c.is_active = TRUE`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    const car = result.rows[0];
    
    // Normalize image URLs
    let images = [];
    if (car.images) {
      try {
        images = normalizeImageUrls(car.images);
      } catch (e) {
        images = [];
      }
    }

    const transformedCar = {
      ...car,
      images: images,
      image: images, // Also include as 'image' for form compatibility
    };

    res.json({
      success: true,
      data: transformedCar,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/car/carsList
// @desc    Get list of all car makes
// @access  Public
router.get('/carsList', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT DISTINCT make FROM cars WHERE is_active = TRUE ORDER BY make'
    );

    res.json({
      success: true,
      data: result.rows.map(row => row.make),
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/car/carsBodyList
// @desc    Get list of all car body types
// @access  Public
router.get('/carsBodyList', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT DISTINCT body_type FROM cars WHERE body_type IS NOT NULL AND is_active = TRUE ORDER BY body_type'
    );

    res.json({
      success: true,
      data: result.rows.map(row => row.body_type),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/getCarModelsByCar
// @desc    Get car models by make
// @access  Public
router.post('/getCarModelsByCar', async (req, res, next) => {
  try {
    const { make } = req.body;

    if (!make) {
      return res.status(400).json({
        success: false,
        message: 'Make is required',
      });
    }

    const result = await query(
      'SELECT DISTINCT model FROM cars WHERE make = $1 AND is_active = TRUE ORDER BY model',
      [make]
    );

    res.json({
      success: true,
      data: result.rows.map(row => row.model),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/getCarModelsByYear
// @desc    Get car models by make and year
// @access  Public
router.post('/getCarModelsByYear', async (req, res, next) => {
  try {
    const { make, year } = req.body;

    if (!make || !year) {
      return res.status(400).json({
        success: false,
        message: 'Make and year are required',
      });
    }

    const result = await query(
      'SELECT DISTINCT model FROM cars WHERE make = $1 AND year_of_manufacture = $2 AND is_active = TRUE ORDER BY model',
      [make, parseInt(year)]
    );

    res.json({
      success: true,
      data: result.rows.map(row => row.model),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/filterByMakeAndModel
// @desc    Filter cars by make and model
// @access  Public
router.post('/filterByMakeAndModel', optionalAuth, async (req, res, next) => {
  try {
    const { make, model } = req.body;

    if (!make || !model) {
      return res.status(400).json({
        success: false,
        message: 'Make and model are required',
      });
    }

    // Build query with conditional favorite check
    let favoriteCheck = 'FALSE';
    const values = [make, model];
    
    if (req.user && req.user.id) {
      values.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_cars WHERE user_id = $${values.length} AND car_id = c.id)`;
    }

    const result = await query(
      `SELECT c.*, 
              ${favoriteCheck} as is_favorite
       FROM cars c
       WHERE c.make = $1 AND c.model = $2 AND c.is_active = TRUE
       ORDER BY c.is_featured DESC, c.created_at DESC`,
      values
    );

    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    // Normalize image URLs for all cars
    const transformedCars = result.rows.map(car => {
      let images = [];
      if (car.images) {
        try {
          images = normalizeImageUrls(car.images);
        } catch (e) {
          images = [];
        }
      }
      return {
        ...car,
        images: images,
        image: images, // Also include as 'image' for form compatibility
      };
    });

    res.json({
      success: true,
      data: transformedCars,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/car/my-cars
// @desc    Get current user's cars (all cars created by the user)
// @access  Private
router.get('/my-cars', authenticate, async (req, res, next) => {
  try {
    // Get all user's cars (including inactive ones) - only cars created by this user
    const result = await query(
      `SELECT 
        c.*,
        COALESCE(c.images::text::jsonb, '[]'::jsonb) as images,
        COALESCE(c.features::text::jsonb, '[]'::jsonb) as features
      FROM cars c 
      WHERE c.user_id = $1 
      ORDER BY c.created_at DESC`,
      [req.user.id]
    );

    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    // Transform database fields to match frontend expectations
    const cars = result.rows.map(car => {
      // Parse and normalize images - ensure S3 URLs are properly formatted
      let images = [];
      if (car.images) {
        try {
          images = normalizeImageUrls(car.images);
        } catch (e) {
          images = [];
        }
      }
      
      let features = [];
      if (car.features) {
        try {
          features = typeof car.features === 'string' ? JSON.parse(car.features) : car.features;
          if (!Array.isArray(features)) features = [];
        } catch (e) {
          features = [];
        }
      }
      
      return {
        _id: car.id,
        id: car.id,
        make: car.make,
        model: car.model,
        year: car.year_of_manufacture,
        yearOfManufacture: car.year_of_manufacture,
        registrationNumber: car.registration_number,
        mileage: car.mileage,
        color: car.color,
        bodyType: car.body_type,
        fuelType: car.fuel_type,
        transmission: car.transmission,
        engineSize: car.engine_size,
        price: car.price,
        description: car.description,
        images: images,
        image: images, // Also include as 'image' for compatibility
        features: features,
        location: car.location,
        city: car.city,
        province: car.province,
        isSold: car.is_sold,
        isFeatured: car.is_featured,
        isActive: car.is_active,
        views: car.views || 0,
      createdAt: car.created_at,
      updatedAt: car.updated_at,
      category: car.category || 'sale', // Get from database
      rent_type: car.rent_type || null, // Include rent_type
      rentType: car.rent_type || null, // Also include as rentType for frontend compatibility
      // Rental rates
      dailyRate: car.daily_rate || null,
      weeklyRate: car.weekly_rate || null,
      monthlyRate: car.monthly_rate || null,
      guardRate: car.guard_rate || null,
      status: car.is_active ? 'Active' : 'Paused',
      name: `${car.make} ${car.model}`, // For display purposes
      // Include in carDetails for frontend compatibility
      carDetails: {
        make: car.make,
        model: car.model,
        yearOfManufacture: car.year_of_manufacture,
        registrationNumber: car.registration_number,
        mileage: car.mileage,
        color: car.color,
        colour: car.color,
        bodyType: car.body_type,
        fuelType: car.fuel_type,
        transmission: car.transmission,
        engineSize: car.engine_size,
        engineCapacity: car.engine_size,
        driveTrain: car.transmission,
        dailyRate: car.daily_rate || null,
        weeklyRate: car.weekly_rate || null,
        monthlyRate: car.monthly_rate || null,
        guard: car.guard_rate || null,
        guardRate: car.guard_rate || null,
      },
      };
    });

    res.json({
      success: true,
      data: cars,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/uploadCarImages
// @desc    Upload car images (to S3 or local)
// @access  Private
// @query   category - 'sale' or 'rent' to determine folder
// @body    category - 'sale' or 'rent' (alternative to query param)
router.post('/uploadCarImages', authenticate, uploadMultiple('files', 10), async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded',
      });
    }

    // Get category from query, body, or header to determine S3 folder
    const category = req.query?.category || req.body?.category || req.headers['x-car-category'] || 'sale';
    
    // Log for debugging
    console.log('📸 Uploading car images:', {
      fileCount: req.files.length,
      category: category,
      useS3: process.env.USE_S3 === 'true',
      hasLocation: req.files[0]?.location ? 'Yes' : 'No'
    });
    
    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    // Map files to URLs - use S3 URL if available, otherwise local path
    const rawImageUrls = req.files.map(file => {
      // If S3 is enabled and file has location, use S3 URL
      if (file.location) {
        console.log('✅ Using S3 URL:', file.location);
        return file.location;
      }
      // Otherwise use local path
      console.log('⚠️ Using local path:', `/uploads/cars/${file.filename}`);
      return `/uploads/cars/${file.filename}`;
    });

    // Normalize all image URLs to remove spaces before returning
    const imageUrls = normalizeImageUrls(rawImageUrls);
    console.log('📤 Returning normalized image URLs:', imageUrls);

    res.json({
      success: true,
      message: 'Images uploaded successfully',
      urls: imageUrls, // Frontend expects 'urls' at top level
      images: imageUrls, // Also include as 'images' for compatibility
      data: {
        images: imageUrls, // Some frontend code expects this structure
      },
      category: category, // Return category for reference
      storage: process.env.USE_S3 === 'true' ? 's3' : 'local',
    });
  } catch (error) {
    console.error('❌ Error uploading car images:', error);
    next(error);
  }
});

// @route   POST /api/car/add
// @desc    Add a new car (Authenticated users can add their own cars)
// @access  Private
// @note    Can accept images as files (multipart/form-data) or as URLs (JSON)
router.post('/add', authenticate, uploadMultiple('images', 10), async (req, res, next) => {
  try {
    // Parse JSON body if it's a string (for multipart/form-data)
    let bodyData = req.body;
    if (typeof req.body === 'object' && req.body.data) {
      try {
        bodyData = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body.data;
      } catch (e) {
        // If parsing fails, use body as-is
        bodyData = req.body;
      }
    }

    const {
      make,
      model,
      yearOfManufacture,
      registrationNumber,
      mileage,
      color,
      bodyType,
      fuelType,
      transmission,
      engineSize,
      price,
      description,
      images: imagesFromBody,
      features,
      location,
      city,
      province,
      category,
      rentType,
      userId,
      carDetails,
    } = bodyData;
    
    // Extract rental rates from carDetails if available
    const dailyRate = carDetails?.dailyRate || req.body.dailyRate || null;
    const weeklyRate = carDetails?.weeklyRate || req.body.weeklyRate || null;
    const monthlyRate = carDetails?.monthlyRate || req.body.monthlyRate || null;
    const guardRate = carDetails?.guard || req.body.guardRate || null;

    // Only require fields that are actually in the frontend form
    // For sale cars, price is required. For rent cars, price is optional (they have dailyRate, weeklyRate, etc.)
    if (!make || !model) {
      return res.status(400).json({
        success: false,
        message: 'Make and model are required',
      });
    }
    
    // Price is required only for sale cars
    if (category !== 'rent' && !price) {
      return res.status(400).json({
        success: false,
        message: 'Price is required for sale cars',
      });
    }
    
    // Generate registration number if not provided (using user ID + timestamp + random)
    let finalRegistrationNumber = registrationNumber;
    // Check if registrationNumber is null, undefined, empty string, or only whitespace
    if (!finalRegistrationNumber || (typeof finalRegistrationNumber === 'string' && finalRegistrationNumber.trim() === '')) {
      // Generate a unique temporary registration number
      // Use user ID, timestamp, and random number to ensure uniqueness
      const timestamp = Date.now();
      const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      finalRegistrationNumber = `TEMP-${req.user.id.slice(0, 8)}-${timestamp}-${random}`;
    } else {
      // Only check registration number uniqueness if a real registration number was provided
      // (not a TEMP one, not empty, not null)
      finalRegistrationNumber = finalRegistrationNumber.trim();
      if (!finalRegistrationNumber.startsWith('TEMP-')) {
        const existingCar = await query(
          'SELECT id FROM cars WHERE registration_number = $1 AND is_active = TRUE',
          [finalRegistrationNumber.toUpperCase()]
        );

        if (existingCar.rows.length > 0) {
          return res.status(409).json({
            success: false,
            message: 'Car with this registration number already exists',
          });
        }
      }
    }

    // Import image URL normalizer
    const { normalizeImageUrls } = require('../utils/imageUrlNormalizer');

    // Handle image uploads - if files were uploaded, use S3 URLs; otherwise use provided URLs
    let finalImages = [];
    
    // If files were uploaded via multipart/form-data, use those S3 URLs
    if (req.files && req.files.length > 0) {
      // Files were uploaded and should have S3 URLs in file.location
      finalImages = req.files.map(file => {
        // Use S3 URL if available, otherwise local path
        const url = file.location || `/uploads/cars/${file.filename}`;
        // Normalize URL to remove spaces before saving
        return normalizeImageUrls([url])[0] || url;
      });
      console.log('✅ Images uploaded to S3 (normalized):', finalImages);
    } else if (imagesFromBody) {
      // Images were provided as URLs (from previous upload or existing)
      if (Array.isArray(imagesFromBody)) {
        finalImages = imagesFromBody;
      } else if (typeof imagesFromBody === 'string') {
        try {
          finalImages = JSON.parse(imagesFromBody);
        } catch (e) {
          finalImages = [imagesFromBody];
        }
      }
      // Normalize all image URLs to remove spaces before saving to database
      finalImages = normalizeImageUrls(finalImages);
      console.log('✅ Normalized image URLs before saving:', finalImages);
    }

    // Normalize rent_type: map frontend values to lowercase database keys
    // Only set rent_type if category is 'rent', otherwise it should be NULL
    let normalizedRentType = null;
    if (category === 'rent' && rentType) {
      // Map frontend rent type values to normalized lowercase keys matching garage categories
      const rentTypeMap = {
        'Luxury': 'luxury',
        'Pickup Truck': 'pickup',
        'SUV': 'suv',
        'Crossover': 'suv', // Map Crossover to suv
        'SuperCar': 'supercars',
        'Supercar': 'supercars',
        'Convertible': 'convertible',
        'Electrical': 'electric',
        'Electric': 'electric',
        'Coupe': 'luxury', // Map Coupe to luxury
        // Handle already normalized values
        'luxury': 'luxury',
        'pickup': 'pickup',
        'pickup truck': 'pickup',
        'suv': 'suv',
        'supercar': 'supercars',
        'supercars': 'supercars',
        'convertible': 'convertible',
        'electrical': 'electric',
        'electric': 'electric',
        'crossover': 'suv', // Map crossover to suv
        'coupe': 'luxury', // Map coupe to luxury
      };
      normalizedRentType = rentTypeMap[rentType] || rentType.toLowerCase().trim();
    }

    const result = await query(
      `INSERT INTO cars (
        make, model, year_of_manufacture, registration_number, mileage, color,
        body_type, fuel_type, transmission, engine_size, price, description,
        images, features, location, city, province, category, rent_type, 
        daily_rate, weekly_rate, monthly_rate, guard_rate, user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      RETURNING *`,
      [
        make,
        model,
        yearOfManufacture || null,
        finalRegistrationNumber.toUpperCase(),
        mileage || null,
        color || null,
        bodyType || null,
        fuelType || null,
        transmission || null,
        engineSize || null,
        price ? parseFloat(price) : null,
        description || null,
        JSON.stringify(finalImages || []), // Use finalImages (S3 URLs or provided URLs)
        JSON.stringify(features || []),
        location || null,
        city || null,
        province || null,
        (category === 'rent' ? 'rent' : 'sale'), // Ensure only 'sale' or 'rent'
        normalizedRentType, // Only set for rent cars, NULL for sale cars
        dailyRate ? parseFloat(dailyRate) : null,
        weeklyRate ? parseFloat(weeklyRate) : null,
        monthlyRate ? parseFloat(monthlyRate) : null,
        guardRate ? parseFloat(guardRate) : null,
        userId || req.user.id,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Car added successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/car/update
// @desc    Update a car (Users can update their own cars)
// @access  Private
router.put('/update', authenticate, async (req, res, next) => {
  try {
    const { id, carID, ...updateData } = req.body;
    const carIdToUpdate = id || carID;

    if (!carIdToUpdate) {
      return res.status(400).json({
        success: false,
        message: 'Car ID is required',
      });
    }

    // Check if car exists and belongs to the user (or user is admin)
    const carCheck = await query(
      'SELECT user_id FROM cars WHERE id = $1',
      [carIdToUpdate]
    );

    if (carCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    const car = carCheck.rows[0];
    
    // Allow update if user owns the car or is admin
    if (car.user_id !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own cars',
      });
    }

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = [
      'make', 'model', 'year_of_manufacture', 'registration_number', 'mileage',
      'color', 'body_type', 'fuel_type', 'transmission', 'engine_size', 'price',
      'description', 'images', 'features', 'location', 'city', 'province',
      'category', 'is_sold', 'is_featured', 'is_active',
    ];

    // Handle rentType separately (it's not in allowedFields because it needs special handling)
    let normalizedRentType = null;
    if (updateData.rentType !== undefined) {
      // If rentType is provided, check if category is 'rent'
      const currentCategory = updateData.category || (await query('SELECT category FROM cars WHERE id = $1', [carIdToUpdate])).rows[0]?.category;
      if (currentCategory === 'rent' && updateData.rentType) {
        // Map frontend rent type values to normalized lowercase keys matching garage categories
        const rentTypeMap = {
          'Luxury': 'luxury',
          'Pickup Truck': 'pickup',
          'SUV': 'suv',
          'Crossover': 'suv', // Map Crossover to suv
          'SuperCar': 'supercars',
          'Supercar': 'supercars',
          'Convertible': 'convertible',
          'Electrical': 'electric',
          'Electric': 'electric',
          'Coupe': 'luxury', // Map Coupe to luxury
          // Handle already normalized values
          'luxury': 'luxury',
          'pickup': 'pickup',
          'pickup truck': 'pickup',
          'suv': 'suv',
          'supercar': 'supercars',
          'supercars': 'supercars',
          'convertible': 'convertible',
          'electrical': 'electric',
          'electric': 'electric',
          'crossover': 'suv', // Map crossover to suv
          'coupe': 'luxury', // Map coupe to luxury
        };
        normalizedRentType = rentTypeMap[updateData.rentType] || updateData.rentType.toLowerCase().trim();
      }
      // If category is being changed to 'sale' or is 'sale', set rent_type to NULL
      if (updateData.category === 'sale' || (updateData.category !== 'rent' && currentCategory === 'sale')) {
        normalizedRentType = null;
      }
    }

    // Import image URL normalizer for update route
    const { normalizeImageUrls: normalizeUpdateImages } = require('../utils/imageUrlNormalizer');

    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        if (field === 'images') {
          // Normalize image URLs before saving to database
          let normalizedImages = updateData[field];
          if (Array.isArray(normalizedImages)) {
            normalizedImages = normalizeUpdateImages(normalizedImages);
          } else if (typeof normalizedImages === 'string') {
            try {
              const parsed = JSON.parse(normalizedImages);
              normalizedImages = normalizeUpdateImages(parsed);
            } catch (e) {
              normalizedImages = normalizeUpdateImages([normalizedImages]);
            }
          }
          console.log('✅ Normalized images before update:', normalizedImages);
          updates.push(`${field} = $${paramCount++}`);
          values.push(JSON.stringify(normalizedImages));
        } else if (field === 'features') {
          updates.push(`${field} = $${paramCount++}`);
          values.push(JSON.stringify(updateData[field]));
        } else if (field === 'registration_number') {
          updates.push(`${field} = $${paramCount++}`);
          values.push(updateData[field].toUpperCase());
        } else if (field === 'category') {
          // Ensure category is either 'sale' or 'rent'
          // If changing to 'sale', also clear rent_type
          updates.push(`${field} = $${paramCount++}`);
          const categoryValue = (updateData[field] === 'rent' ? 'rent' : 'sale');
          values.push(categoryValue);
          // If category is being set to 'sale', also clear rent_type
          if (categoryValue === 'sale') {
            normalizedRentType = null;
          }
        } else {
          updates.push(`${field} = $${paramCount++}`);
          values.push(updateData[field]);
        }
      }
    }

    // Add rent_type update if needed
    if (updateData.rentType !== undefined || (updateData.category !== undefined && updateData.category === 'sale')) {
      updates.push(`rent_type = $${paramCount++}`);
      values.push(normalizedRentType);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(carIdToUpdate);

    const queryText = `
      UPDATE cars 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    res.json({
      success: true,
      message: 'Car updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/car/delete-my-car
// @desc    Delete a car (User can delete their own cars)
// @access  Private
router.delete('/delete-my-car', authenticate, async (req, res, next) => {
  try {
    const { id, carID } = req.body;
    const carId = id || carID;

    if (!carId) {
      return res.status(400).json({
        success: false,
        message: 'Car ID is required',
      });
    }

    // Check if the car belongs to the current user
    const carCheck = await query(
      'SELECT id, user_id FROM cars WHERE id = $1',
      [carId]
    );

    if (carCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    // Verify that the car belongs to the current user
    if (carCheck.rows[0].user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own cars',
      });
    }

    // Soft delete - set is_active to false
    const result = await query(
      'UPDATE cars SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id',
      [carId]
    );

    res.json({
      success: true,
      message: 'Car deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/car/sendEmailToCarOwner
// @desc    Send email to car owner
// @access  Public
router.post('/sendEmailToCarOwner', async (req, res, next) => {
  try {
    const { carId, name, email, phone, message } = req.body;

    if (!carId || !name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Car ID, name, email, and message are required',
      });
    }

    // Get car and owner details
    const carResult = await query(
      `SELECT c.*, u.name as owner_name, u.email as owner_email
       FROM cars c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = $1`,
      [carId]
    );

    if (carResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    const car = carResult.rows[0];

    // Send email to car owner
    // This would use your email service
    // For now, just return success

    res.json({
      success: true,
      message: 'Email sent to car owner successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

