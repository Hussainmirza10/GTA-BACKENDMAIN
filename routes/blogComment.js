const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// TODO: Implement blog comment routes
// See ROUTES_TODO.md for endpoint specifications

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM blog_comments WHERE is_approved = TRUE ORDER BY created_at DESC');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

router.get('/blog/:blogId', optionalAuth, async (req, res, next) => {
  try {
    const { blogId } = req.params;
    const result = await query('SELECT * FROM blog_comments WHERE blog_id = $1 AND is_approved = TRUE ORDER BY created_at DESC', [blogId]);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

