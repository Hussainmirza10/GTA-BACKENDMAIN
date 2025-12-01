const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// @route   GET /api/tax
// @desc    Get all tax rates (with optional filters)
// @access  Public
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { country, state, page = 1, limit = 10 } = req.query;
    
    let queryText = 'SELECT * FROM tax_rates WHERE 1=1';
    const values = [];
    let paramCount = 1;
    
    // Filter by active status if not admin
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      queryText += ' AND is_active = TRUE';
    }
    
    // Add filters if provided
    if (country) {
      queryText += ` AND name ILIKE $${paramCount++}`;
      values.push(`%${country}%`);
    }
    
    if (state) {
      queryText += ` AND name ILIKE $${paramCount++}`;
      values.push(`%${state}%`);
    }
    
    queryText += ' ORDER BY created_at DESC';
    
    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    queryText += ` LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), offset);
    
    const result = await query(queryText, values);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM tax_rates WHERE 1=1';
    const countValues = [];
    let countParam = 1;
    
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
      countQuery += ' AND is_active = TRUE';
    }
    
    if (country) {
      countQuery += ` AND name ILIKE $${countParam++}`;
      countValues.push(`%${country}%`);
    }
    
    if (state) {
      countQuery += ` AND name ILIKE $${countParam++}`;
      countValues.push(`%${state}%`);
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
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/tax
// @desc    Create a new tax rate (Admin)
// @access  Private (Admin)
router.post('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { name, rate, type = 'percentage', applies_to = 'all', is_active = true } = req.body;
    
    if (!name || rate === undefined || rate === null) {
      return res.status(400).json({
        success: false,
        message: 'Name and rate are required',
      });
    }
    
    if (type !== 'percentage' && type !== 'fixed') {
      return res.status(400).json({
        success: false,
        message: 'Type must be "percentage" or "fixed"',
      });
    }
    
    if (applies_to && !['all', 'products', 'shipping'].includes(applies_to)) {
      return res.status(400).json({
        success: false,
        message: 'applies_to must be "all", "products", or "shipping"',
      });
    }
    
    const taxId = uuidv4();
    
    const result = await query(
      `INSERT INTO tax_rates (id, name, rate, type, applies_to, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [taxId, name, parseFloat(rate), type, applies_to, is_active]
    );
    
    res.status(201).json({
      success: true,
      message: 'Tax rate created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/tax/:id
// @desc    Update a tax rate (Admin)
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, rate, type, applies_to, is_active } = req.body;
    
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    
    if (rate !== undefined && rate !== null) {
      updates.push(`rate = $${paramCount++}`);
      values.push(parseFloat(rate));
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
    
    if (applies_to !== undefined) {
      if (!['all', 'products', 'shipping'].includes(applies_to)) {
        return res.status(400).json({
          success: false,
          message: 'applies_to must be "all", "products", or "shipping"',
        });
      }
      updates.push(`applies_to = $${paramCount++}`);
      values.push(applies_to);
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
      UPDATE tax_rates 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    
    const result = await query(queryText, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tax rate not found',
      });
    }
    
    res.json({
      success: true,
      message: 'Tax rate updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/tax/:id
// @desc    Delete a tax rate (Admin)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query('DELETE FROM tax_rates WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tax rate not found',
      });
    }
    
    res.json({
      success: true,
      message: 'Tax rate deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/tax/calculate
// @desc    Calculate tax for an amount
// @access  Public
router.post('/calculate', optionalAuth, async (req, res, next) => {
  try {
    const { amount, country, state, includesTax = false } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid amount is required',
      });
    }
    
    // Find applicable tax rate
    let queryText = 'SELECT * FROM tax_rates WHERE is_active = TRUE';
    const values = [];
    let paramCount = 1;
    
    // Simple matching - in a real app, you'd have country/state fields
    if (country) {
      queryText += ` AND name ILIKE $${paramCount++}`;
      values.push(`%${country}%`);
    }
    
    queryText += ' ORDER BY created_at DESC LIMIT 1';
    
    const result = await query(queryText, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No applicable tax rate found',
      });
    }
    
    const taxRate = result.rows[0];
    const numericAmount = parseFloat(amount);
    let taxAmount = 0;
    let total = 0;
    
    if (taxRate.type === 'percentage') {
      if (includesTax) {
        // If tax is included, calculate backwards
        total = numericAmount;
        taxAmount = total - (total / (1 + taxRate.rate / 100));
      } else {
        // If tax is not included, add it
        taxAmount = (numericAmount * taxRate.rate) / 100;
        total = numericAmount + taxAmount;
      }
    } else {
      // Fixed amount
      taxAmount = parseFloat(taxRate.rate);
      total = includesTax ? numericAmount : numericAmount + taxAmount;
    }
    
    res.json({
      success: true,
      data: {
        rate: taxRate.rate,
        rateType: taxRate.type,
        taxAmount: parseFloat(taxAmount.toFixed(2)),
        total: parseFloat(total.toFixed(2)),
        amount: numericAmount,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

