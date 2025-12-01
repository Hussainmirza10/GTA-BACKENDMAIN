const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// @route   GET /api/categories/attributes
// @desc    Get all attributes
// @access  Public
router.get('/', async (req, res, next) => {
  try {
    const { categoryId } = req.query;

    let queryText = 'SELECT a.*, c.name as category_name FROM attributes a LEFT JOIN categories c ON a.category_id = c.id WHERE 1=1';
    const values = [];
    let paramCount = 1;

    if (categoryId) {
      queryText += ` AND a.category_id = $${paramCount++}`;
      values.push(categoryId);
    }

    queryText += ' ORDER BY a.order_index ASC, a.name ASC';

    const result = await query(queryText, values);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/categories/attributes
// @desc    Create a new attribute (Admin)
// @access  Private (Admin)
router.post('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { categoryId, name, type, values: attrValues, isRequired, orderIndex } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        success: false,
        message: 'Name and type are required',
      });
    }

    const validTypes = ['text', 'number', 'boolean', 'select', 'color'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid type. Valid types: ${validTypes.join(', ')}`,
      });
    }

    const attributeId = uuidv4();

    const result = await query(
      `INSERT INTO attributes (id, category_id, name, type, values, is_required, order_index)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        attributeId,
        categoryId || null,
        name,
        type,
        (type === 'select' || type === 'color') ? JSON.stringify(attrValues || []) : null,
        isRequired || false,
        orderIndex || 0,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Attribute created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/categories/attributes/:id
// @desc    Update an attribute (Admin)
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, type, values: attrValues, isRequired, orderIndex } = req.body;

    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }

    if (type !== undefined) {
      const validTypes = ['text', 'number', 'boolean', 'select', 'color'];
      if (!validTypes.includes(type)) {
        return res.status(400).json({
          success: false,
          message: `Invalid type. Valid types: ${validTypes.join(', ')}`,
        });
      }
      updates.push(`type = $${paramCount++}`);
      values.push(type);
    }

    if (attrValues !== undefined) {
      updates.push(`values = $${paramCount++}`);
      values.push(JSON.stringify(attrValues));
    }

    if (isRequired !== undefined) {
      updates.push(`is_required = $${paramCount++}`);
      values.push(isRequired);
    }

    if (orderIndex !== undefined) {
      updates.push(`order_index = $${paramCount++}`);
      values.push(orderIndex);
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
      UPDATE attributes 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Attribute not found',
      });
    }

    res.json({
      success: true,
      message: 'Attribute updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/categories/attributes/:id
// @desc    Delete an attribute (Admin)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM attributes WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Attribute not found',
      });
    }

    res.json({
      success: true,
      message: 'Attribute deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

