const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/quotes
// @desc    Create a new quote request
// @access  Public
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const { quoteType, name, phone, address, importLocation, budget, timeline, notes } = req.body;

    // Validation
    if (!quoteType || !name || !phone || !address || !importLocation) {
      return res.status(400).json({
        success: false,
        message: 'Quote type, name, phone, address, and import location are required',
      });
    }

    if (!['car', 'accessories'].includes(quoteType)) {
      return res.status(400).json({
        success: false,
        message: 'Quote type must be either "car" or "accessories"',
      });
    }

    const result = await query(
      `INSERT INTO quotes (quote_type, name, phone, address, import_location, budget, timeline, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
       RETURNING *`,
      [quoteType, name, phone, address, importLocation, budget || null, timeline || null, notes || null]
    );

    res.status(201).json({
      success: true,
      message: 'Quote request submitted successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/quotes
// @desc    Get all quotes (Admin only)
// @access  Private (Admin)
router.get('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, quoteType } = req.query;
    const offset = (page - 1) * limit;
    const values = [];
    let paramCount = 1;

    let queryText = 'SELECT * FROM quotes WHERE 1=1';
    let countQuery = 'SELECT COUNT(*) FROM quotes WHERE 1=1';

    if (status) {
      queryText += ` AND status = $${paramCount}`;
      countQuery += ` AND status = $${paramCount}`;
      values.push(status);
      paramCount++;
    }

    if (quoteType) {
      queryText += ` AND quote_type = $${paramCount}`;
      countQuery += ` AND quote_type = $${paramCount}`;
      values.push(quoteType);
      paramCount++;
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);

    const [quotesResult, countResult] = await Promise.all([
      query(queryText, values),
      query(countQuery, values.slice(0, -2)), // Remove limit and offset for count
    ]);

    const total = parseInt(countResult.rows[0].count, 10);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: quotesResult.rows,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/quotes/:id
// @desc    Get a single quote by ID (Admin only)
// @access  Private (Admin)
router.get('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query('SELECT * FROM quotes WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found',
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/quotes/:id
// @desc    Update quote status (Admin only)
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (status && !['pending', 'contacted', 'quoted', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Valid statuses: pending, contacted, quoted, completed, cancelled',
      });
    }

    const updates = [];
    const values = [];
    let paramCount = 1;

    if (status) {
      updates.push(`status = $${paramCount++}`);
      values.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const queryText = `
      UPDATE quotes 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found',
      });
    }

    res.json({
      success: true,
      message: 'Quote updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/quotes/:id
// @desc    Delete a quote (Admin only)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM quotes WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found',
      });
    }

    res.json({
      success: true,
      message: 'Quote deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

