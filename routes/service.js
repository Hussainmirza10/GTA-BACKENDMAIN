const express = require('express');
const { query } = require('../config/database');
const { authenticate, isAdmin, optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// @route   GET /api/services
// @desc    Get all services (active only for public, all for admin)
// @access  Public/Admin
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, service_type, search, status } = req.query;
    const offset = (page - 1) * limit;

    const values = [];
    let paramCount = 1;

    let queryText = 'SELECT * FROM services WHERE 1=1';

    // Filter by service type
    if (service_type && (service_type === 'mechanic' || service_type === 'towing')) {
      queryText += ` AND service_type = $${paramCount++}`;
      values.push(service_type);
    }

    // Filter by status
    if (status === 'inactive' && (req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      queryText += ` AND is_active = FALSE`;
    } else if (!status || status === 'active') {
      // Public users and default: only show active services
      if (!(req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
        queryText += ` AND is_active = TRUE`;
      } else if (status === 'active') {
        queryText += ` AND is_active = TRUE`;
      }
    }

    // Search filter
    if (search) {
      queryText += ` AND (
        company_name ILIKE $${paramCount} OR 
        description ILIKE $${paramCount} OR 
        location ILIKE $${paramCount} OR
        phone ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM services WHERE 1=1';
    const countValues = [];
    let countParam = 1;

    if (service_type && (service_type === 'mechanic' || service_type === 'towing')) {
      countQuery += ` AND service_type = $${countParam++}`;
      countValues.push(service_type);
    }

    if (status === 'inactive' && (req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      countQuery += ` AND is_active = FALSE`;
    } else if (!status || status === 'active') {
      if (!(req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
        countQuery += ` AND is_active = TRUE`;
      } else if (status === 'active') {
        countQuery += ` AND is_active = TRUE`;
      }
    }

    if (search) {
      countQuery += ` AND (
        company_name ILIKE $${countParam} OR 
        description ILIKE $${countParam} OR 
        location ILIKE $${countParam} OR
        phone ILIKE $${countParam}
      )`;
      countValues.push(`%${search}%`);
      countParam++;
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
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/services/:id
// @desc    Get service by ID
// @access  Public/Admin
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;

    let queryText = 'SELECT * FROM services WHERE id = $1';
    const values = [id];

    // Public users only see active services
    if (!(req.user?.role === 'admin' || req.user?.role === 'superadmin')) {
      queryText += ' AND is_active = TRUE';
    }

    const result = await query(queryText, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found',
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

// @route   POST /api/services
// @desc    Create a new service
// @access  Private (Admin)
router.post('/', authenticate, isAdmin, async (req, res, next) => {
  try {
    const {
      companyName,
      company_name,
      description,
      phone,
      location,
      serviceType,
      service_type,
      isActive,
      is_active,
    } = req.body;

    // Validate required fields
    if (!companyName && !company_name) {
      return res.status(400).json({
        success: false,
        message: 'Company name is required',
      });
    }

    if (!serviceType && !service_type) {
      return res.status(400).json({
        success: false,
        message: 'Service type is required',
      });
    }

    // Validate service type
    const finalServiceType = (serviceType || service_type || '').toLowerCase();
    if (finalServiceType !== 'mechanic' && finalServiceType !== 'towing') {
      return res.status(400).json({
        success: false,
        message: 'Service type must be either "mechanic" or "towing"',
      });
    }

    const serviceId = uuidv4();

    const result = await query(
      `INSERT INTO services (
        id, company_name, description, phone, location, service_type, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        serviceId,
        companyName || company_name,
        description || null,
        phone || null,
        location || null,
        finalServiceType,
        isActive !== undefined ? (isActive === true || isActive === 'true') : (is_active !== undefined ? (is_active === true || is_active === 'true') : true),
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Service created successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/services/:id
// @desc    Update a service
// @access  Private (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if service exists
    const existingService = await query('SELECT id FROM services WHERE id = $1', [id]);
    if (existingService.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found',
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = {
      companyName: 'company_name',
      company_name: 'company_name',
      description: 'description',
      phone: 'phone',
      location: 'location',
      serviceType: 'service_type',
      service_type: 'service_type',
      isActive: 'is_active',
      is_active: 'is_active',
    };

    // Process each field
    for (const [frontendField, dbField] of Object.entries(allowedFields)) {
      if (updateData[frontendField] !== undefined) {
        // Validate service_type if being updated
        if (dbField === 'service_type') {
          const serviceTypeValue = (updateData[frontendField] || '').toLowerCase();
          if (serviceTypeValue !== 'mechanic' && serviceTypeValue !== 'towing' && serviceTypeValue !== '') {
            return res.status(400).json({
              success: false,
              message: 'Service type must be either "mechanic" or "towing"',
            });
          }
          if (serviceTypeValue) {
            updates.push(`${dbField} = $${paramCount++}`);
            values.push(serviceTypeValue);
          }
        } else if (dbField === 'is_active') {
          // Handle boolean field
          const boolValue = updateData[frontendField] === true || updateData[frontendField] === 'true' || updateData[frontendField] === 1;
          updates.push(`${dbField} = $${paramCount++}`);
          values.push(boolValue);
        } else {
          // Handle string fields
          updates.push(`${dbField} = $${paramCount++}`);
          values.push(updateData[frontendField] || null);
        }
      }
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
      UPDATE services 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await query(queryText, values);

    res.json({
      success: true,
      message: 'Service updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/services/:id
// @desc    Delete a service (soft delete by setting is_active to false)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if service exists
    const existingService = await query('SELECT id FROM services WHERE id = $1', [id]);
    if (existingService.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found',
      });
    }

    // Soft delete - set status to inactive
    await query(
      'UPDATE services SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [id]
    );

    res.json({
      success: true,
      message: 'Service deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;



