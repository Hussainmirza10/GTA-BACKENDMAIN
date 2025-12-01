const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// @route   GET /api/coupons
// @desc    Get all coupons (with optional filters)
// @access  Public
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { page = 1, limit = 10, active, expired } = req.query;
    
    let queryText = 'SELECT * FROM coupons WHERE 1=1';
    const values = [];
    let paramCount = 1;
    
    // Filter by active status if not admin
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      queryText += ' AND is_active = TRUE';
    } else if (active !== undefined) {
      queryText += ` AND is_active = $${paramCount++}`;
      values.push(active === 'true');
    }
    
    // Filter expired coupons
    if (expired === 'true') {
      queryText += ` AND valid_until < CURRENT_TIMESTAMP`;
    } else if (expired === 'false') {
      queryText += ` AND (valid_until IS NULL OR valid_until >= CURRENT_TIMESTAMP)`;
    }
    
    queryText += ' ORDER BY created_at DESC';
    
    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    queryText += ` LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), offset);
    
    const result = await query(queryText, values);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM coupons WHERE 1=1';
    const countValues = [];
    let countParam = 1;
    
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      countQuery += ' AND is_active = TRUE';
    } else if (active !== undefined) {
      countQuery += ` AND is_active = $${countParam++}`;
      countValues.push(active === 'true');
    }
    
    if (expired === 'true') {
      countQuery += ` AND valid_until < CURRENT_TIMESTAMP`;
    } else if (expired === 'false') {
      countQuery += ` AND (valid_until IS NULL OR valid_until >= CURRENT_TIMESTAMP)`;
    }
    
    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    // Transform data to match frontend expectations
    const transformedCoupons = result.rows.map(coupon => ({
      ...coupon,
      _id: coupon.id,
      discountType: coupon.type,
      discountValue: coupon.value,
      expiresAt: coupon.valid_until,
      validFrom: coupon.valid_from,
      minimumAmount: coupon.minimum_amount,
      maximumDiscount: coupon.maximum_discount,
      usageLimit: coupon.usage_limit,
      usedCount: coupon.used_count || 0,
    }));
    
    res.json({
      success: true,
      coupons: transformedCoupons,
      data: transformedCoupons, // Also include as data for compatibility
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/coupons
// @desc    Create a new coupon (Admin)
// @access  Private (Admin)
router.post('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const {
      code,
      type,
      value,
      minimum_amount,
      maximum_discount,
      usage_limit,
      valid_from,
      valid_until,
      is_active = true,
    } = req.body;
    
    if (!code || !type || value === undefined || value === null) {
      return res.status(400).json({
        success: false,
        message: 'Code, type, and value are required',
      });
    }
    
    if (type !== 'percentage' && type !== 'fixed') {
      return res.status(400).json({
        success: false,
        message: 'Type must be "percentage" or "fixed"',
      });
    }
    
    // Check if code already exists
    const existingCoupon = await query('SELECT id FROM coupons WHERE UPPER(code) = UPPER($1)', [code]);
    if (existingCoupon.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code already exists',
      });
    }
    
    const couponId = uuidv4();
    
    const result = await query(
      `INSERT INTO coupons (id, code, type, value, minimum_amount, maximum_discount, usage_limit, valid_from, valid_until, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        couponId,
        code.toUpperCase(),
        type,
        parseFloat(value),
        minimum_amount ? parseFloat(minimum_amount) : null,
        maximum_discount ? parseFloat(maximum_discount) : null,
        usage_limit ? parseInt(usage_limit) : null,
        valid_from || null,
        valid_until || null,
        is_active,
      ]
    );
    
    const coupon = result.rows[0];
    const transformedCoupon = {
      ...coupon,
      _id: coupon.id,
      discountType: coupon.type,
      discountValue: coupon.value,
      expiresAt: coupon.valid_until,
      validFrom: coupon.valid_from,
      minimumAmount: coupon.minimum_amount,
      maximumDiscount: coupon.maximum_discount,
      usageLimit: coupon.usage_limit,
      usedCount: coupon.used_count || 0,
    };
    
    res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      data: transformedCoupon,
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/coupons/:id
// @desc    Update a coupon (Admin)
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      code,
      type,
      value,
      minimum_amount,
      maximum_discount,
      usage_limit,
      valid_from,
      valid_until,
      is_active,
    } = req.body;
    
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (code !== undefined) {
      // Check if new code conflicts with existing coupon
      const existingCoupon = await query(
        'SELECT id FROM coupons WHERE UPPER(code) = UPPER($1) AND id != $2',
        [code, id]
      );
      if (existingCoupon.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Coupon code already exists',
        });
      }
      updates.push(`code = $${paramCount++}`);
      values.push(code.toUpperCase());
    }
    
    if (type !== undefined) {
      if (type !== 'percentage' && type !== 'fixed') {
        return res.status(400).json({
          success: false,
          message: 'Type must be "percentage" or "fixed"',
        });
      }
      updates.push(`type = $${paramCount++}`);
      values.push(type);
    }
    
    if (value !== undefined && value !== null) {
      updates.push(`value = $${paramCount++}`);
      values.push(parseFloat(value));
    }
    
    if (minimum_amount !== undefined) {
      updates.push(`minimum_amount = $${paramCount++}`);
      values.push(minimum_amount ? parseFloat(minimum_amount) : null);
    }
    
    if (maximum_discount !== undefined) {
      updates.push(`maximum_discount = $${paramCount++}`);
      values.push(maximum_discount ? parseFloat(maximum_discount) : null);
    }
    
    if (usage_limit !== undefined) {
      updates.push(`usage_limit = $${paramCount++}`);
      values.push(usage_limit ? parseInt(usage_limit) : null);
    }
    
    if (valid_from !== undefined) {
      updates.push(`valid_from = $${paramCount++}`);
      values.push(valid_from || null);
    }
    
    if (valid_until !== undefined) {
      updates.push(`valid_until = $${paramCount++}`);
      values.push(valid_until || null);
    }
    
    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount++}`);
      values.push(is_active);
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
      UPDATE coupons 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    
    const result = await query(queryText, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found',
      });
    }
    
    const coupon = result.rows[0];
    const transformedCoupon = {
      ...coupon,
      _id: coupon.id,
      discountType: coupon.type,
      discountValue: coupon.value,
      expiresAt: coupon.valid_until,
      validFrom: coupon.valid_from,
      minimumAmount: coupon.minimum_amount,
      maximumDiscount: coupon.maximum_discount,
      usageLimit: coupon.usage_limit,
      usedCount: coupon.used_count || 0,
    };
    
    res.json({
      success: true,
      message: 'Coupon updated successfully',
      data: transformedCoupon,
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/coupons/:id
// @desc    Delete a coupon (Admin)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query('DELETE FROM coupons WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found',
      });
    }
    
    res.json({
      success: true,
      message: 'Coupon deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/coupons/validate
// @desc    Validate a coupon code
// @access  Public
router.post('/validate', optionalAuth, async (req, res, next) => {
  try {
    const { code, amount, products, categories } = req.body;
    
    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code is required',
      });
    }
    
    // Find coupon by code
    const result = await query(
      'SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = TRUE',
      [code]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Invalid coupon code',
      });
    }
    
    const coupon = result.rows[0];
    const now = new Date();
    
    // Check if coupon is expired
    if (coupon.valid_until && new Date(coupon.valid_until) < now) {
      return res.status(400).json({
        success: false,
        message: 'Coupon has expired',
      });
    }
    
    // Check if coupon is not yet valid
    if (coupon.valid_from && new Date(coupon.valid_from) > now) {
      return res.status(400).json({
        success: false,
        message: 'Coupon is not yet valid',
      });
    }
    
    // Check usage limit
    if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      return res.status(400).json({
        success: false,
        message: 'Coupon usage limit reached',
      });
    }
    
    // Calculate discount
    let discountAmount = 0;
    const numericAmount = amount ? parseFloat(amount) : 0;
    
    if (coupon.type === 'percentage') {
      discountAmount = (numericAmount * parseFloat(coupon.value)) / 100;
      if (coupon.maximum_discount && discountAmount > coupon.maximum_discount) {
        discountAmount = parseFloat(coupon.maximum_discount);
      }
    } else {
      discountAmount = parseFloat(coupon.value);
    }
    
    // Check minimum amount
    if (coupon.minimum_amount && numericAmount < coupon.minimum_amount) {
      return res.status(400).json({
        success: false,
        message: `Minimum purchase amount of ${coupon.minimum_amount} required`,
      });
    }
    
    const finalAmount = numericAmount - discountAmount;
    
    res.json({
      success: true,
      data: {
        valid: true,
        coupon: {
          ...coupon,
          _id: coupon.id,
          discountType: coupon.type,
          discountValue: coupon.value,
        },
        discountAmount: parseFloat(discountAmount.toFixed(2)),
        finalAmount: parseFloat(Math.max(0, finalAmount).toFixed(2)),
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

