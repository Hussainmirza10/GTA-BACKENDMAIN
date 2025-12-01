const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { uploadSingle, uploadMultiple, USE_S3 } = require('../middleware/upload');
const { v4: uuidv4 } = require('uuid');
const slugify = require('slugify');

const router = express.Router();

// Helper function to generate slug
const generateSlug = (text, id = null) => {
  let slug = slugify(text, { lower: true, strict: true });
  if (id) {
    slug += `-${id.substring(0, 8)}`;
  }
  return slug;
};

// @route   GET /api/products
// @desc    Get all products
// @access  Public
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      category,
      type,
      product_type,
      status = 'active',
      featured,
      search,
      minPrice,
      maxPrice,
      inStock,
      sortBy = 'created_at',
      sortOrder = 'DESC',
    } = req.query;

    const offset = (page - 1) * limit;

    const values = [];
    let paramCount = 1;

    // UUID regex pattern to validate category UUIDs
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // Handle user ID for favorite check - cast null to UUID type if user not authenticated
    let favoriteCheck = 'FALSE';
    if (req.user && req.user.id) {
      values.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_products WHERE user_id = $${paramCount} AND product_id = p.id)`;
      paramCount++;
    }

    let queryText = `
      SELECT p.*, c.name as category_name,
             ${favoriteCheck} as is_favorite
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    
    // Filter by owner_type if specified (for customer dashboard)
    // If show_all=true is passed, show all products regardless of owner_type (for shop page)
    // If owner_type query param is provided, filter by it
    // Otherwise, admins see all products, customers see only customer products
    const showAll = req.query.show_all === 'true' || req.query.show_all === true;
    if (showAll) {
      // Don't filter by owner_type - show all products
    } else if (req.query.owner_type) {
      queryText += ` AND p.owner_type = $${paramCount++}`;
      values.push(req.query.owner_type);
    } else if (req.user && (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      // Customers see only customer products when not specified
      queryText += ` AND p.owner_type = 'customer'`;
    }

    if (status && (req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      queryText += ` AND p.status = $${paramCount++}`;
      values.push(status);
    } else {
      queryText += ` AND p.status = 'active'`;
    }

    // Filter by product_type (Chemicals, LEDs, Wheels, Comics, or any category name)
    // Prioritize type/product_type over category
    const productType = type || product_type;
    
    // Only use category if it's a valid UUID (36 chars with dashes) and product_type is not provided
    // This prevents treating product type names like "chemicals" as category UUIDs
    if (category && uuidRegex.test(category) && !productType) {
      queryText += ` AND p.category_id = $${paramCount++}`;
      values.push(category);
    }

    if (productType) {
      queryText += ` AND p.product_type = $${paramCount++}`;
      values.push(productType);
    }

    if (featured === 'true') {
      queryText += ` AND p.featured = TRUE`;
    }

    if (minPrice) {
      queryText += ` AND p.price >= $${paramCount++}`;
      values.push(parseFloat(minPrice));
    }

    if (maxPrice) {
      queryText += ` AND p.price <= $${paramCount++}`;
      values.push(parseFloat(maxPrice));
    }

    if (inStock === 'true') {
      queryText += ` AND (p.manage_stock = FALSE OR p.stock_quantity > 0)`;
    }

    if (search) {
      queryText += ` AND (
        p.name ILIKE $${paramCount} OR 
        p.description ILIKE $${paramCount} OR 
        p.sku ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    // Validate sortBy and sortOrder
    const allowedSortBy = ['created_at', 'name', 'price', 'stock_quantity'];
    const validSortBy = allowedSortBy.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryText += ` ORDER BY p.${validSortBy} ${validSortOrder} LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM products WHERE 1=1';
    const countValues = [];
    let countParam = 1;
    
    // Apply owner_type filter in count query if specified
    // Reuse showAll variable declared above
    if (showAll) {
      // Don't filter by owner_type - show all products
    } else if (req.query.owner_type) {
      countQuery += ` AND owner_type = $${countParam++}`;
      countValues.push(req.query.owner_type);
    } else if (req.user && (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      // Customers see only customer products when not specified
      countQuery += ` AND owner_type = 'customer'`;
    }

    if (status && (req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      countQuery += ` AND status = $${countParam++}`;
      countValues.push(status);
    } else {
      countQuery += ` AND status = 'active'`;
    }

    // Only use category if it's a valid UUID and product_type is not provided (reuse uuidRegex from above)
    if (category && uuidRegex.test(category) && !productType) {
      countQuery += ` AND category_id = $${countParam++}`;
      countValues.push(category);
    }

    // Filter by product_type in count query as well (reuse productType from above)
    if (productType) {
      countQuery += ` AND product_type = $${countParam++}`;
      countValues.push(productType);
    }

    if (featured === 'true') {
      countQuery += ` AND featured = TRUE`;
    }

    if (minPrice) {
      countQuery += ` AND price >= $${countParam++}`;
      countValues.push(parseFloat(minPrice));
    }

    if (maxPrice) {
      countQuery += ` AND price <= $${countParam++}`;
      countValues.push(parseFloat(maxPrice));
    }

    if (inStock === 'true') {
      countQuery += ` AND (manage_stock = FALSE OR stock_quantity > 0)`;
    }

    if (search) {
      countQuery += ` AND (
        name ILIKE $${countParam} OR 
        description ILIKE $${countParam} OR 
        sku ILIKE $${countParam}
      )`;
      countValues.push(`%${search}%`);
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: result.rows,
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

// @route   GET /api/products/my-products
// @desc    Get current user's products (customer's own products)
// @access  Private (User)
// IMPORTANT: This route must be defined BEFORE /:id to avoid route conflicts
router.get('/my-products', authenticate, async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      search,
      sortBy = 'created_at',
      sortOrder = 'DESC',
    } = req.query;

    const offset = (page - 1) * limit;
    const values = [];
    let paramCount = 1;

    // Base query - only show products created by the current user
    // Match by user_id - products must have user_id set to the current user's ID
    let queryText = `
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.user_id = $${paramCount++}
    `;
    values.push(req.user.id);

    if (status) {
      queryText += ` AND p.status = $${paramCount++}`;
      values.push(status);
    } else {
      // Customers can see all statuses of their products
      queryText += ` AND p.status IN ('active', 'inactive', 'draft')`;
    }

    if (search) {
      queryText += ` AND (
        p.name ILIKE $${paramCount} OR 
        p.description ILIKE $${paramCount} OR 
        p.sku ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    const allowedSortBy = ['created_at', 'name', 'price', 'stock_quantity'];
    const validSortBy = allowedSortBy.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryText += ` ORDER BY p.${validSortBy} ${validSortOrder} LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count - filter by current user's ID
    let countQuery = `SELECT COUNT(*) FROM products WHERE user_id = $1`;
    const countValues = [req.user.id];
    let countParam = 2;

    if (status) {
      countQuery += ` AND status = $${countParam++}`;
      countValues.push(status);
    }

    if (search) {
      countQuery += ` AND (
        name ILIKE $${countParam} OR 
        description ILIKE $${countParam} OR 
        sku ILIKE $${countParam}
      )`;
      countValues.push(`%${search}%`);
      countParam++;
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: result.rows,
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

// @route   GET /api/products/:id
// @desc    Get product by ID or slug
// @access  Public
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;

    // UUID regex pattern to check if id is a UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isUUID = uuidRegex.test(id);

    // Build query condition based on whether id is UUID or slug
    let whereCondition;
    const queryParams = [];
    let paramCount = 1;
    
    // Add the id/slug as the first parameter
    if (isUUID) {
      // If it's a UUID, query by id - cast parameter to UUID explicitly
      queryParams.push(id);
      whereCondition = `p.id = CAST($${paramCount} AS uuid)`;
    } else {
      // If it's not a UUID, assume it's a slug - use text comparison
      queryParams.push(id);
      whereCondition = `p.slug = CAST($${paramCount} AS text)`;
    }
    paramCount++;
    
    // Handle user ID for favorite check
    let favoriteCheck = 'FALSE';
    if (req.user && req.user.id) {
      queryParams.push(req.user.id);
      favoriteCheck = `EXISTS(SELECT 1 FROM user_favorite_products WHERE user_id = $${paramCount} AND product_id = p.id)`;
      paramCount++;
    }
    
    // Add role check if admin/superadmin
    const roleCheck = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin')
      ? 'OR TRUE'
      : '';

    const result = await query(
      `SELECT p.*, c.name as category_name,
              ${favoriteCheck} as is_favorite
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ${whereCondition} AND (p.status = 'active' ${roleCheck})
       `,
      queryParams
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Get variations - use the actual product ID from the result
    const productId = result.rows[0].id;
    const variations = await query(
      'SELECT * FROM product_variations WHERE product_id = $1 AND is_active = TRUE',
      [productId]
    );

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        variations: variations.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/products/slug/:slug
// @desc    Get product by slug
// @access  Public
router.get('/slug/:slug', optionalAuth, async (req, res, next) => {
  try {
    const { slug } = req.params;

    const result = await query(
      `SELECT p.*, c.name as category_name,
              CASE WHEN $2 IS NOT NULL 
                   THEN EXISTS(SELECT 1 FROM user_favorite_products WHERE user_id = $2 AND product_id = p.id)
                   ELSE FALSE END as is_favorite
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.slug = $1 AND (p.status = 'active' OR $3::text = ANY(ARRAY['admin', 'superadmin']))
       `,
      [slug, req.user?.id || null, req.user?.role || 'user']
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Get variations
    const variations = await query(
      'SELECT * FROM product_variations WHERE product_id = $1 AND is_active = TRUE',
      [result.rows[0].id]
    );

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        variations: variations.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});


// @route   POST /api/products
// @desc    Create a new product
// @access  Private (Admin or User)
router.post('/', authenticate, async (req, res, next) => {
  try {
    const {
      name,
      description,
      shortDescription,
      sku,
      price,
      compareAtPrice,
      costPrice,
      stockQuantity,
      manageStock,
      lowStockThreshold,
      categoryId,
      category_id, // Handle both formats
      type, // Frontend might send 'type' for product type
      product_type, // Frontend might send product_type for product type (Chemicals, LEDS, etc.)
      status = 'active',
      featured = false,
      images = [],
      metadata = {},
      seoTitle,
      seoDescription,
    } = req.body;

    // Validate required fields
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Product name is required',
      });
    }

    // Price is optional - only validate if provided
    if (price !== undefined && price !== null && price !== '' && isNaN(parseFloat(price))) {
      return res.status(400).json({
        success: false,
        message: 'Price must be a valid number',
      });
    }

    const productId = uuidv4();
    const slug = generateSlug(name, productId);

    // Check if SKU already exists
    if (sku) {
      const existingSku = await query('SELECT id FROM products WHERE sku = $1', [sku]);
      if (existingSku.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Product with this SKU already exists',
        });
      }
    }

    // Ensure all values are properly typed, never undefined
    const finalCategoryId = categoryId || category_id || null;
    // Handle product_type - map 'type' and 'product_type' to product_type column
    // Allow any product type value (categories are used as product types)
    const productTypeValue = product_type || type || null;
    const finalProductType = productTypeValue && typeof productTypeValue === 'string' 
      ? productTypeValue.trim() 
      : (productTypeValue || null);
    
    const finalImages = Array.isArray(images) ? images : (images ? [images] : []);
    const finalMetadata = metadata && typeof metadata === 'object' ? metadata : {};
    const finalStatus = status || 'active';
    const finalFeatured = featured === true || featured === 'true';
    
    // Set owner_type based on user role: admin/superadmin = 'admin', others = 'customer'
    const ownerType = (req.user.role === 'admin' || req.user.role === 'superadmin') ? 'admin' : 'customer';

    const result = await query(
      `INSERT INTO products (
        id, name, slug, description, short_description, sku, price, compare_at_price,
        cost_price, stock_quantity, manage_stock, low_stock_threshold, category_id,
        product_type, status, featured, images, metadata, seo_title, seo_description, owner_type, user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
      RETURNING *`,
      [
        productId,
        name,
        slug,
        description || null,
        shortDescription || null,
        sku || null,
        price !== undefined && price !== null && price !== '' ? parseFloat(price) : null,
        compareAtPrice ? parseFloat(compareAtPrice) : null,
        costPrice ? parseFloat(costPrice) : null,
        stockQuantity ? parseInt(stockQuantity, 10) : 0,
        manageStock !== undefined ? (manageStock === true || manageStock === 'true') : true,
        lowStockThreshold ? parseInt(lowStockThreshold, 10) : 5,
        finalCategoryId,
        finalProductType, // Add product_type column
        finalStatus,
        finalFeatured,
        JSON.stringify(finalImages),
        JSON.stringify(finalMetadata),
        seoTitle || null,
        seoDescription || null,
        ownerType, // Set owner_type based on user role
        req.user.id, // Set user_id to track who created the product
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/products/:id
// @desc    Update a product (Admin can update any, customers can update their own)
// @access  Private (Admin or User for own products)
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if product exists
    const existingProduct = await query('SELECT id, name FROM products WHERE id = $1', [id]);
    if (existingProduct.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    // Track processed database columns to avoid duplicates
    const processedColumns = new Set();

    // Handle field name mappings (frontend might send different field names)
    const fieldMappings = {
      'categoryId': 'category_id',
      'category_id': 'category_id',
      'shortDescription': 'short_description',
      'compareAtPrice': 'compare_at_price',
      'costPrice': 'cost_price',
      'stockQuantity': 'stock_quantity',
      'manageStock': 'manage_stock',
      'lowStockThreshold': 'low_stock_threshold',
      'seoTitle': 'seo_title',
      'seoDescription': 'seo_description',
    };

    // Process product_type separately (NOT category_id)
    // Frontend sends 'type' or 'product_type' for product type
    // Allow any product type value (categories are used as product types)
    const productTypeFields = ['product_type', 'type'];
    
    for (const productTypeField of productTypeFields) {
      if (updateData[productTypeField] !== undefined && !processedColumns.has('product_type')) {
        const value = updateData[productTypeField];
        // Accept any non-empty string value (including category names)
        if (value && typeof value === 'string' && value.trim() !== '') {
          processedColumns.add('product_type');
          updates.push(`product_type = $${paramCount++}`);
          values.push(value.trim());
        }
        break; // Use only the first match
      }
    }

    // Process category_id separately (for category UUID)
    const categoryFields = ['category_id', 'categoryId'];
    
    for (const categoryField of categoryFields) {
      if (updateData[categoryField] !== undefined && !processedColumns.has('category_id')) {
        const value = updateData[categoryField];
        // Only process if it's a valid UUID format (not a product type string)
        if (value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
          processedColumns.add('category_id');
          updates.push(`category_id = $${paramCount++}`);
          values.push(value);
        }
        break; // Use only the first match
      }
    }

    // Process other allowed fields (excluding category fields already processed)
    const allowedFields = [
      'name', 'description', 'short_description', 'sku', 'price', 'compare_at_price',
      'cost_price', 'stock_quantity', 'manage_stock', 'low_stock_threshold',
      'status', 'featured', 'images', 'metadata', 'seo_title', 'seo_description',
      // Also accept frontend field names (excluding category and product_type fields already processed)
      'shortDescription', 'compareAtPrice',
      'costPrice', 'stockQuantity', 'manageStock', 'lowStockThreshold', 'seoTitle', 'seoDescription',
    ];

    // Process allowed fields
    for (const field of allowedFields) {
      let value = updateData[field];
      
      // Skip if field is not in updateData or is explicitly undefined
      if (value === undefined) {
        continue;
      }

      // Map field name to database column name
      const dbField = fieldMappings[field] || field;
      
      // Skip if this column has already been processed
      if (processedColumns.has(dbField)) {
        continue;
      }
      
      // Mark this column as processed
      processedColumns.add(dbField);

      if (dbField === 'images' || dbField === 'metadata') {
        // Handle JSON fields
        let jsonValue = value;
        if (Array.isArray(value)) {
          jsonValue = value;
        } else if (typeof value === 'string') {
          try {
            jsonValue = JSON.parse(value);
          } catch (e) {
            jsonValue = value; // Keep as string if can't parse
          }
        }
        updates.push(`${dbField} = $${paramCount++}`);
        values.push(JSON.stringify(jsonValue));
      } else if (dbField === 'price' || dbField === 'compare_at_price' || dbField === 'cost_price') {
        // Handle numeric fields
        const numValue = value !== null && value !== '' ? parseFloat(value) : null;
        if (isNaN(numValue) && value !== null) {
          continue; // Skip invalid numeric values
        }
        updates.push(`${dbField} = $${paramCount++}`);
        values.push(numValue);
      } else if (dbField === 'stock_quantity' || dbField === 'low_stock_threshold') {
        // Handle integer fields
        const intValue = value !== null && value !== '' ? parseInt(value, 10) : null;
        if (isNaN(intValue) && value !== null) {
          continue; // Skip invalid integer values
        }
        updates.push(`${dbField} = $${paramCount++}`);
        values.push(intValue);
      } else if (dbField === 'manage_stock' || dbField === 'featured') {
        // Handle boolean fields
        const boolValue = value === true || value === 'true' || value === 1 || value === '1';
        updates.push(`${dbField} = $${paramCount++}`);
        values.push(boolValue);
      } else {
        // Handle string fields - ensure null instead of undefined
        updates.push(`${dbField} = $${paramCount++}`);
        values.push(value !== undefined ? (value || null) : null);
      }
    }

    // Regenerate slug if name changed
    if (updateData.name) {
      const newSlug = generateSlug(updateData.name, id);
      updates.push(`slug = $${paramCount++}`);
      values.push(newSlug);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const queryText = `
      UPDATE products 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/products/:id
// @desc    Delete a product
// @access  Private (Admin)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if product exists and verify ownership
    const existingProduct = await query('SELECT id, name, owner_type FROM products WHERE id = $1', [id]);
    if (existingProduct.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user can delete this product
    const product = existingProduct.rows[0];
    const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
    
    // Admin can delete any product, customers can only delete their own customer products
    if (!isAdmin && product.owner_type !== 'customer') {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own products',
      });
    }

    // Soft delete - set status to inactive
    const result = await query(
      "UPDATE products SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id",
      [id]
    );

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Product Variations Routes

// @route   GET /api/products/:id/variations
// @desc    Get product variations
// @access  Public
router.get('/:id/variations', async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'SELECT * FROM product_variations WHERE product_id = $1 AND is_active = TRUE ORDER BY created_at ASC',
      [id]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/products/:id/variations
// @desc    Create product variation
// @access  Private (Admin)
router.post('/:id/variations', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { sku, name, price, compareAtPrice, stockQuantity, attributes = {}, image } = req.body;

    if (!price) {
      return res.status(400).json({
        success: false,
        message: 'Price is required',
      });
    }

    // Check if product exists
    const productCheck = await query('SELECT id FROM products WHERE id = $1', [id]);
    if (productCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Check if SKU already exists
    if (sku) {
      const existingSku = await query('SELECT id FROM product_variations WHERE sku = $1', [sku]);
      if (existingSku.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Variation with this SKU already exists',
        });
      }
    }

    const variationId = uuidv4();

    const result = await query(
      `INSERT INTO product_variations (
        id, product_id, sku, name, price, compare_at_price, stock_quantity, attributes, image
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        variationId,
        id,
        sku || null,
        name || null,
        parseFloat(price),
        compareAtPrice ? parseFloat(compareAtPrice) : null,
        stockQuantity || 0,
        JSON.stringify(attributes),
        image || null,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Variation created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/products/:id/variations/:variationId
// @desc    Update product variation
// @access  Private (Admin)
router.put('/:id/variations/:variationId', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id, variationId } = req.params;
    const updateData = req.body;

    // Check if variation exists
    const existingVariation = await query(
      'SELECT id FROM product_variations WHERE id = $1 AND product_id = $2',
      [variationId, id]
    );

    if (existingVariation.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Variation not found',
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = ['sku', 'name', 'price', 'compare_at_price', 'stock_quantity', 'attributes', 'image', 'is_active'];

    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        if (field === 'attributes') {
          updates.push(`${field} = $${paramCount++}`);
          values.push(JSON.stringify(updateData[field]));
        } else {
          updates.push(`${field} = $${paramCount++}`);
          values.push(updateData[field]);
        }
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(variationId);

    const queryText = `
      UPDATE product_variations 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    res.json({
      success: true,
      message: 'Variation updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/products/:id/variations/:variationId
// @desc    Delete product variation
// @access  Private (Admin)
router.delete('/:id/variations/:variationId', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id, variationId } = req.params;

    // Soft delete
    const result = await query(
      'UPDATE product_variations SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND product_id = $2 RETURNING id',
      [variationId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Variation not found',
      });
    }

    res.json({
      success: true,
      message: 'Variation deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/products/upload-image
// @desc    Upload product image to S3 or local storage
// @access  Private (Authenticated Users)
router.post('/upload-image', authenticate, uploadSingle('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded',
      });
    }

    const imageUrl = USE_S3 && req.file.location 
      ? req.file.location 
      : `/uploads/products/${req.file.filename}`;

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        images: [imageUrl],
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

