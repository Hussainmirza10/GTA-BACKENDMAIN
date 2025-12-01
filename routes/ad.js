const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// TODO: Implement ad routes
// See ROUTES_TODO.md for endpoint specifications

router.get('/getAll', optionalAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const result = await query(
      `SELECT * FROM ads 
       WHERE is_active = TRUE 
       AND (start_date IS NULL OR start_date <= $1)
       AND (end_date IS NULL OR end_date >= $1)
       ORDER BY created_at DESC`,
      [now]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

