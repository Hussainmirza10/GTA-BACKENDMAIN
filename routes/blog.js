const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');
const { v4: uuidv4 } = require('uuid');
const slugify = require('slugify');

const router = express.Router();

// Helper function to generate slug from string
const generateSlug = (text, id = null) => {
  let slug = slugify(text, { lower: true, strict: true });
  if (id) {
    slug += `-${id.substring(0, 8)}`;
  }
  return slug;
};

// @route   GET /api/blogs/getAll
// @desc    Get all blogs (published for public, all for admin)
// @access  Public/Admin
router.get('/getAll', optionalAuth, async (req, res, next) => {
  try {
    // Admin/superadmin can see all blogs, public users only see published
    let queryText = 'SELECT * FROM blogs WHERE 1=1';
    const values = [];
    
    if (req.user?.role === 'admin' || req.user?.role === 'superadmin') {
      // Admin sees all blogs
      queryText += ' ORDER BY created_at DESC';
    } else {
      // Public users only see published blogs
      queryText += ' AND is_published = TRUE ORDER BY published_at DESC, created_at DESC';
    }
    
    const result = await query(queryText, values);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/blogs/get/:id
// @desc    Get blog by ID or slug
// @access  Public
router.get('/get/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Check if the parameter looks like a UUID (format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isUUID = uuidRegex.test(id);
    
    // Build query - cast UUID to text for comparison, or query by slug
    // Admin can see any blog, public users only see published
    let queryText;
    const values = [id];
    
    if (isUUID) {
      // If it's a UUID format, try to match by ID (cast UUID to text) or slug
      queryText = 'SELECT * FROM blogs WHERE (id::text = $1 OR slug = $1)';
    } else {
      // If it's not a UUID format, it must be a slug
      queryText = 'SELECT * FROM blogs WHERE slug = $1';
    }
    
    if (req.user?.role !== 'admin' && req.user?.role !== 'superadmin') {
      queryText += ' AND is_published = TRUE';
    }
    
    const result = await query(queryText, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Blog not found' });
    }
    
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/blogs/add
// @desc    Create a new blog
// @access  Private (Admin)
router.post('/add', authenticate, isAdmin, async (req, res, next) => {
  try {
    const {
      title,
      content,
      excerpt,
      category,
      featured_image,
      is_published = false,
      tags = [],
      seo_title,
      seo_description,
    } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Title and content are required',
      });
    }

    const blogId = uuidv4();
    let slug = generateSlug(title, blogId);

    // Check if slug already exists
    const existingSlug = await query('SELECT id FROM blogs WHERE slug = $1', [slug]);
    if (existingSlug.rows.length > 0) {
      // Append blog ID if slug exists
      slug = `${slug}-${blogId.substring(0, 8)}`;
    }

    // Get author ID from authenticated user
    const authorId = req.user.id;

    const result = await query(
      `INSERT INTO blogs (
        id, title, slug, content, excerpt, featured_image, author_id,
        category, tags, is_published, published_at, seo_title, seo_description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        blogId,
        title,
        slug,
        content,
        excerpt || null,
        featured_image || null,
        authorId,
        category || null,
        JSON.stringify(Array.isArray(tags) ? tags : []),
        is_published === true || is_published === 'true',
        is_published === true || is_published === 'true' ? new Date() : null,
        seo_title || null,
        seo_description || null,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Blog created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/blogs/update
// @desc    Update a blog
// @access  Private (Admin)
router.put('/update', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { blogID, id, ...updateData } = req.body;
    const blogIdToUpdate = blogID || id;

    if (!blogIdToUpdate) {
      return res.status(400).json({
        success: false,
        message: 'Blog ID is required',
      });
    }

    // Check if blog exists
    const existingBlog = await query('SELECT id, title FROM blogs WHERE id = $1', [blogIdToUpdate]);
    if (existingBlog.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = [
      'title', 'content', 'excerpt', 'featured_image', 'category',
      'tags', 'is_published', 'seo_title', 'seo_description',
    ];

    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        if (field === 'tags') {
          // Handle JSON array
          updates.push(`${field} = $${paramCount++}`);
          values.push(JSON.stringify(Array.isArray(updateData[field]) ? updateData[field] : []));
        } else if (field === 'is_published') {
          // Handle boolean
          const isPublished = updateData[field] === true || updateData[field] === 'true';
          updates.push(`${field} = $${paramCount++}`);
          values.push(isPublished);
          
          // Set published_at if publishing
          if (isPublished && !updateData.published_at) {
            updates.push(`published_at = $${paramCount++}`);
            values.push(new Date());
          } else if (!isPublished) {
            updates.push(`published_at = $${paramCount++}`);
            values.push(null);
          }
        } else {
          updates.push(`${field} = $${paramCount++}`);
          values.push(updateData[field] || null);
        }
      }
    }

    // Regenerate slug if title changed
    if (updateData.title) {
      const newSlug = generateSlug(updateData.title, blogIdToUpdate);
      updates.push(`slug = $${paramCount++}`);
      values.push(newSlug);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(blogIdToUpdate);

    const queryText = `
      UPDATE blogs 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    res.json({
      success: true,
      message: 'Blog updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/blogs/delete
// @desc    Delete a blog (soft delete - set is_published to false)
// @access  Private (Admin)
router.delete('/delete', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { blogID, id } = req.body;
    const blogIdToDelete = blogID || id;

    if (!blogIdToDelete) {
      return res.status(400).json({
        success: false,
        message: 'Blog ID is required',
      });
    }

    // Soft delete - set is_published to false
    const result = await query(
      'UPDATE blogs SET is_published = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id',
      [blogIdToDelete]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    res.json({
      success: true,
      message: 'Blog deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/blogs/upload-image
// @desc    Upload blog featured image
// @access  Private (Admin)
router.post('/upload-image', authenticate, isAdmin, uploadSingle('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded',
      });
    }

    const imageUrl = `/uploads/blogs/${req.file.filename}`;

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: imageUrl,
        image: imageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

