const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');
const slugify = require('slugify');

const router = express.Router();

// @route   GET /api/categories
// @desc    Get all categories
// @access  Public
router.get('/', async (req, res, next) => {
  try {
    const { parentId, includeInactive } = req.query;

    let queryText = 'SELECT * FROM categories WHERE 1=1';
    const values = [];
    let paramCount = 1;

    if (!includeInactive || includeInactive === 'false') {
      queryText += ' AND is_active = TRUE';
    }

    if (parentId) {
      if (parentId === 'null' || parentId === 'root') {
        queryText += ' AND parent_id IS NULL';
      } else {
        queryText += ` AND parent_id = $${paramCount++}`;
        values.push(parentId);
      }
    }

    queryText += ' ORDER BY order_index ASC, name ASC';

    const result = await query(queryText, values);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/categories/tree
// @desc    Get categories as tree structure
// @access  Public
router.get('/tree', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT * FROM categories WHERE is_active = TRUE ORDER BY order_index ASC, name ASC'
    );

    // Build tree structure
    const categories = result.rows;
    const categoryMap = new Map();
    const tree = [];

    // Create map of all categories
    categories.forEach(cat => {
      categoryMap.set(cat.id, { ...cat, children: [] });
    });

    // Build tree
    categories.forEach(cat => {
      const category = categoryMap.get(cat.id);
      if (cat.parent_id) {
        const parent = categoryMap.get(cat.parent_id);
        if (parent) {
          parent.children.push(category);
        }
      } else {
        tree.push(category);
      }
    });

    res.json({
      success: true,
      data: tree,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/categories/:id
// @desc    Get category by ID
// @access  Public
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query('SELECT * FROM categories WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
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

// @route   POST /api/categories
// @desc    Create a new category (Admin)
// @access  Private (Admin)
router.post('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { name, description, image, parentId, orderIndex, isActive = true } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required',
      });
    }

    const categoryId = uuidv4();
    const slug = slugify(name, { lower: true, strict: true }) + '-' + categoryId.substring(0, 8);

    const result = await query(
      `INSERT INTO categories (id, name, slug, description, image, parent_id, order_index, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [categoryId, name, slug, description || null, image || null, parentId || null, orderIndex || 0, isActive]
    );

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/categories/:id
// @desc    Update a category (Admin)
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, image, parentId, orderIndex, isActive } = req.body;

    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      const slug = slugify(name, { lower: true, strict: true }) + '-' + id.substring(0, 8);
      updates.push(`name = $${paramCount++}, slug = $${paramCount++}`);
      values.push(name, slug);
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }

    if (image !== undefined) {
      updates.push(`image = $${paramCount++}`);
      values.push(image);
    }

    if (parentId !== undefined) {
      updates.push(`parent_id = $${paramCount++}`);
      values.push(parentId || null);
    }

    if (orderIndex !== undefined) {
      updates.push(`order_index = $${paramCount++}`);
      values.push(orderIndex);
    }

    if (isActive !== undefined) {
      updates.push(`is_active = $${paramCount++}`);
      values.push(isActive);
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
      UPDATE categories 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/categories/:id
// @desc    Delete a category (Admin)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if category has children or products
    const childrenResult = await query('SELECT COUNT(*) FROM categories WHERE parent_id = $1', [id]);
    const productsResult = await query('SELECT COUNT(*) FROM products WHERE category_id = $1', [id]);

    if (parseInt(childrenResult.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category with subcategories',
      });
    }

    if (parseInt(productsResult.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category with products',
      });
    }

    const result = await query('DELETE FROM categories WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

