const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const { authenticate, isAdmin, isSuperAdmin } = require('../middleware/auth');
const { nameValidation, emailValidation, phoneValidation, handleValidationErrors } = require('../utils/validation');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// @route   GET /api/user/me
// @desc    Get current user profile
// @access  Private
router.get('/me', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, email, name, phone, avatar, role, is_verified, is_active, created_at 
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: {
        user: result.rows[0],
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/user/update
// @desc    Update user profile
// @access  Private
router.put('/update', [nameValidation, phoneValidation, handleValidationErrors], async (req, res, next) => {
  try {
    const { name, phone, avatar } = req.body;
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }

    if (phone !== undefined) {
      updates.push(`phone = $${paramCount++}`);
      values.push(phone);
    }

    if (avatar !== undefined) {
      updates.push(`avatar = $${paramCount++}`);
      values.push(avatar);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    values.push(req.user.id);
    const queryText = `
      UPDATE users 
      SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${paramCount}
      RETURNING id, email, name, phone, avatar, role, is_verified, created_at, updated_at
    `;

    const result = await query(queryText, values);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: result.rows[0],
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/addOrRemoveFavourite
// @desc    Add or remove car from favorites
// @access  Private
router.post('/addOrRemoveFavourite', async (req, res, next) => {
  try {
    const { carId } = req.body;

    if (!carId) {
      return res.status(400).json({
        success: false,
        message: 'Car ID is required',
      });
    }

    // Check if car exists
    const carCheck = await query('SELECT id FROM cars WHERE id = $1', [carId]);
    if (carCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Car not found',
      });
    }

    // Check if already favorite
    const existing = await query(
      'SELECT id FROM user_favorite_cars WHERE user_id = $1 AND car_id = $2',
      [req.user.id, carId]
    );

    if (existing.rows.length > 0) {
      // Remove from favorites
      await query(
        'DELETE FROM user_favorite_cars WHERE user_id = $1 AND car_id = $2',
        [req.user.id, carId]
      );

      res.json({
        success: true,
        message: 'Car removed from favorites',
        data: { isFavorite: false },
      });
    } else {
      // Add to favorites
      await query(
        'INSERT INTO user_favorite_cars (user_id, car_id) VALUES ($1, $2)',
        [req.user.id, carId]
      );

      res.json({
        success: true,
        message: 'Car added to favorites',
        data: { isFavorite: true },
      });
    }
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/getUserFavouriteCars
// @desc    Get user's favorite cars
// @access  Private
router.post('/getUserFavouriteCars', async (req, res, next) => {
  try {
    const { userId } = req.body;
    const targetUserId = userId || req.user.id;

    // Only allow users to see their own favorites, unless admin
    if (targetUserId !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const result = await query(
      `SELECT c.*, ufc.created_at as favorited_at
       FROM user_favorite_cars ufc
       JOIN cars c ON ufc.car_id = c.id
       WHERE ufc.user_id = $1
       ORDER BY ufc.created_at DESC`,
      [targetUserId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/addOrRemoveFavouriteProduct
// @desc    Add or remove product from favorites
// @access  Private
router.post('/addOrRemoveFavouriteProduct', async (req, res, next) => {
  try {
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required',
      });
    }

    // Check if product exists
    const productCheck = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (productCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Check if already favorite
    const existing = await query(
      'SELECT id FROM user_favorite_products WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    if (existing.rows.length > 0) {
      // Remove from favorites
      await query(
        'DELETE FROM user_favorite_products WHERE user_id = $1 AND product_id = $2',
        [req.user.id, productId]
      );

      res.json({
        success: true,
        message: 'Product removed from favorites',
        data: { isFavorite: false },
      });
    } else {
      // Add to favorites
      await query(
        'INSERT INTO user_favorite_products (user_id, product_id) VALUES ($1, $2)',
        [req.user.id, productId]
      );

      res.json({
        success: true,
        message: 'Product added to favorites',
        data: { isFavorite: true },
      });
    }
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/getUserFavouriteProducts
// @desc    Get user's favorite products
// @access  Private
router.post('/getUserFavouriteProducts', async (req, res, next) => {
  try {
    const { userId } = req.body;
    const targetUserId = userId || req.user.id;

    // Only allow users to see their own favorites, unless admin
    if (targetUserId !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const result = await query(
      `SELECT p.*, ufp.created_at as favorited_at
       FROM user_favorite_products ufp
       JOIN products p ON ufp.product_id = p.id
       WHERE ufp.user_id = $1
       ORDER BY ufp.created_at DESC`,
      [targetUserId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/change-password
// @desc    Change user password
// @access  Private
router.post('/change-password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long',
      });
    }

    // Get user with password
    const result = await query(
      'SELECT password FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, result.rows[0].password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    await query(
      'UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashedPassword, req.user.id]
    );

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/user/getAll
// @desc    Get all users (Admin only)
// @access  Private (Admin)
router.get('/getAll', isAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT id, email, name, phone, avatar, role, is_verified, is_active, created_at
      FROM users
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    if (role) {
      queryText += ` AND role = $${paramCount++}`;
      values.push(role);
    }

    if (search) {
      queryText += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(limit, offset);

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM users WHERE 1=1';
    const countValues = [];
    let countParamCount = 1;

    if (role) {
      countQuery += ` AND role = $${countParamCount++}`;
      countValues.push(role);
    }

    if (search) {
      countQuery += ` AND (name ILIKE $${countParamCount} OR email ILIKE $${countParamCount})`;
      countValues.push(`%${search}%`);
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: {
        users: result.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/user/active
// @desc    Get active logged-in users (users with refresh_token)
// @access  Private (Admin)
router.get('/active', isAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT id, email, name, phone, avatar, role, is_verified, is_active, 
             refresh_token, created_at, updated_at
      FROM users
      WHERE refresh_token IS NOT NULL AND refresh_token != ''
    `;
    const values = [];
    let paramCount = 1;

    if (search) {
      queryText += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }

    // Show all users with active refresh tokens (including admins)
    queryText += ` AND is_active = TRUE`;
    queryText += ` ORDER BY COALESCE(updated_at, created_at) DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(limit, offset);

    const result = await query(queryText, values);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) FROM users 
      WHERE refresh_token IS NOT NULL AND refresh_token != '' AND is_active = TRUE
    `;
    const countValues = [];
    let countParamCount = 1;

    if (search) {
      countQuery += ` AND (name ILIKE $${countParamCount} OR email ILIKE $${countParamCount})`;
      countValues.push(`%${search}%`);
      countParamCount++;
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: {
        users: result.rows.map(user => ({
          ...user,
          hasRefreshToken: !!user.refresh_token,
          lastActive: user.updated_at,
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/user/delete
// @desc    Delete a user (Superadmin only)
// @access  Private (Superadmin)
router.delete('/delete', isSuperAdmin, async (req, res, next) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required',
      });
    }

    // Prevent deleting yourself
    if (userId === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account',
      });
    }

    const result = await query('DELETE FROM users WHERE id = $1 RETURNING id', [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

