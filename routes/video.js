const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// @route   GET /api/video/getAll
// @desc    Get all videos (public active videos, or all for admin)
// @access  Public/Admin
router.get('/getAll', optionalAuth, async (req, res, next) => {
  try {
    let queryText = 'SELECT * FROM videos WHERE 1=1';
    const values = [];

    // If not admin, only show active videos
    if (!(req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      queryText += ' AND is_active = TRUE';
    }

    queryText += ' ORDER BY created_at DESC';

    const result = await query(queryText, values);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/video/my-videos
// @desc    Get current user's videos (all videos created by the user)
// @access  Private
router.get('/my-videos', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM videos 
       WHERE owner_id = $1 
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/video/getById
// @desc    Get video by ID
// @access  Public
router.post('/getById', optionalAuth, async (req, res, next) => {
  try {
    const { videoId, videoID } = req.body;
    const id = videoId || videoID;

    if (!id) {
      return res.status(400).json({ success: false, message: 'Video ID is required' });
    }

    let queryText = 'SELECT * FROM videos WHERE id = $1';
    const values = [id];

    // If not admin, only show active videos
    if (!(req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      queryText += ' AND is_active = TRUE';
    }

    const result = await query(queryText, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/video/add
// @desc    Add a new video (User can add their own videos)
// @access  Private
router.post('/add', authenticate, async (req, res, next) => {
  try {
    const { title, description, videoUrl, category, thumbnailUrl, duration } = req.body;

    if (!title || !videoUrl) {
      return res.status(400).json({
        success: false,
        message: 'Title and video URL are required',
      });
    }

    const videoId = uuidv4();

    const result = await query(
      `INSERT INTO videos (id, title, description, video_url, thumbnail_url, category, owner_id, duration, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        videoId,
        title,
        description || null,
        videoUrl,
        thumbnailUrl || null,
        category || null,
        req.user.id, // Set owner_id to the logged-in user
        duration ? parseInt(duration, 10) : null,
        true, // Default to active
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Video created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/video/update
// @desc    Update a video (User can update their own videos, admin can update any)
// @access  Private
router.put('/update', authenticate, async (req, res, next) => {
  try {
    const { videoID, videoId, title, description, videoUrl, category, thumbnailUrl, duration, isActive, status } = req.body;
    const id = videoID || videoId;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Video ID is required',
      });
    }

    // Check if video exists
    const videoCheck = await query('SELECT id, owner_id FROM videos WHERE id = $1', [id]);

    if (videoCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Video not found',
      });
    }

    // If user is not admin, verify they own the video
    if (!(req.user.role === 'admin' || req.user.role === 'superadmin')) {
      if (videoCheck.rows[0].owner_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only update your own videos',
        });
      }
    }

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramCount++}`);
      values.push(title);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }
    if (videoUrl !== undefined) {
      updates.push(`video_url = $${paramCount++}`);
      values.push(videoUrl);
    }
    if (thumbnailUrl !== undefined) {
      updates.push(`thumbnail_url = $${paramCount++}`);
      values.push(thumbnailUrl);
    }
    if (category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(category);
    }
    if (duration !== undefined) {
      updates.push(`duration = $${paramCount++}`);
      values.push(duration ? parseInt(duration, 10) : null);
    }
    if (isActive !== undefined || status !== undefined) {
      // Map status to isActive if needed
      const activeValue = isActive !== undefined ? isActive : (status === 'Active' || status === 'active');
      updates.push(`is_active = $${paramCount++}`);
      values.push(activeValue);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const result = await query(
      `UPDATE videos SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    res.json({
      success: true,
      message: 'Video updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/video/delete-my-video
// @desc    Delete a video (User can delete their own videos)
// @access  Private
router.delete('/delete-my-video', authenticate, async (req, res, next) => {
  try {
    const { videoID, videoId } = req.body;
    const id = videoID || videoId;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Video ID is required',
      });
    }

    // Check if the video belongs to the current user
    const videoCheck = await query(
      'SELECT id, owner_id FROM videos WHERE id = $1',
      [id]
    );

    if (videoCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Video not found',
      });
    }

    // Verify that the video belongs to the current user
    if (videoCheck.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own videos',
      });
    }

    // Soft delete - set is_active to false
    const result = await query(
      'UPDATE videos SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id',
      [id]
    );

    res.json({
      success: true,
      message: 'Video deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/video/delete
// @desc    Delete a video (Admin can delete any video)
// @access  Private (Admin)
router.delete('/delete', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { videoID, videoId, id } = req.body;
    const videoIdToDelete = videoID || videoId || id;

    if (!videoIdToDelete) {
      return res.status(400).json({
        success: false,
        message: 'Video ID is required',
      });
    }

    // Soft delete - set is_active to false
    const result = await query(
      'UPDATE videos SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id',
      [videoIdToDelete]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Video not found',
      });
    }

    res.json({
      success: true,
      message: 'Video deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

