const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// TODO: Implement forum routes
// See ROUTES_TODO.md for endpoint specifications

router.get('/categories', optionalAuth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM forum_categories WHERE is_active = TRUE ORDER BY order_index ASC, name ASC');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

router.get('/topics', optionalAuth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM forum_topics ORDER BY is_pinned DESC, created_at DESC');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

router.get('/stats', optionalAuth, async (req, res, next) => {
  try {
    // TODO: Implement forum stats
    res.json({ success: true, message: 'Forum stats endpoint - TODO' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

