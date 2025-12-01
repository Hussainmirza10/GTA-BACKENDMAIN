const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// @route   GET /api/address-book
// @desc    Get all addresses for the authenticated user
// @access  Private
router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_primary DESC, created_at DESC',
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/address-book/primary
// @desc    Get primary address for the authenticated user
// @access  Private
router.get('/primary', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT * FROM addresses WHERE user_id = $1 AND is_primary = TRUE LIMIT 1',
      [req.user.id]
    );
    res.json({ success: true, data: result.rows[0] || null });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/address-book/:id
// @desc    Get address by ID
// @access  Private
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/address-book
// @desc    Create a new address
// @access  Private
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      email,
      phoneNumber,
      company,
      address1,
      address2,
      city,
      state,
      postcode,
      country,
      addressType,
      primary: isPrimary,
      fullAddress,
    } = req.body;

    // Validate required fields
    if (!name || !email || !phoneNumber || !address1 || !city || !state || !postcode || !country) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, email, phoneNumber, address1, city, state, postcode, and country are required',
      });
    }

    // Generate fullAddress if not provided
    const generatedFullAddress = fullAddress || `${address1}${address2 ? `, ${address2}` : ''}, ${city}, ${state}, ${postcode}, ${country}`;

    // If this address is marked as primary, unset other primary addresses
    await transaction(async (client) => {
      if (isPrimary) {
        await client.query(
          'UPDATE addresses SET is_primary = FALSE WHERE user_id = $1',
          [req.user.id]
        );
      }

      const addressId = uuidv4();
      
      // Insert new address
      const result = await client.query(
        `INSERT INTO addresses (
          id, user_id, name, email, phone_number, company, address1, address2,
          city, state, postcode, country, address_type, full_address, is_primary
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING *`,
        [
          addressId,
          req.user.id,
          name,
          email,
          phoneNumber,
          company || null,
          address1,
          address2 || null,
          city,
          state,
          postcode,
          country,
          addressType || 'Home',
          generatedFullAddress,
          isPrimary || false,
        ]
      );

      res.status(201).json({
        success: true,
        message: 'Address created successfully',
        data: result.rows[0],
      });
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/address-book/:id
// @desc    Update an existing address
// @access  Private
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      name,
      email,
      phoneNumber,
      company,
      address1,
      address2,
      city,
      state,
      postcode,
      country,
      addressType,
      primary: isPrimary,
      fullAddress,
    } = req.body;

    // Check if address exists and belongs to user
    const checkResult = await query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // Generate fullAddress if not provided
    const generatedFullAddress = fullAddress || `${address1}${address2 ? `, ${address2}` : ''}, ${city}, ${state}, ${postcode}, ${country}`;

    // If this address is marked as primary, unset other primary addresses
    await transaction(async (client) => {
      if (isPrimary) {
        await client.query(
          'UPDATE addresses SET is_primary = FALSE WHERE user_id = $1 AND id != $2',
          [req.user.id, id]
        );
      }

      // Update address
      const result = await client.query(
        `UPDATE addresses SET
          name = COALESCE($3, name),
          email = COALESCE($4, email),
          phone_number = COALESCE($5, phone_number),
          company = COALESCE($6, company),
          address1 = COALESCE($7, address1),
          address2 = COALESCE($8, address2),
          city = COALESCE($9, city),
          state = COALESCE($10, state),
          postcode = COALESCE($11, postcode),
          country = COALESCE($12, country),
          address_type = COALESCE($13, address_type),
          full_address = COALESCE($14, full_address),
          is_primary = COALESCE($15, is_primary),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND user_id = $2
        RETURNING *`,
        [
          id,
          req.user.id,
          name,
          email,
          phoneNumber,
          company,
          address1,
          address2,
          city,
          state,
          postcode,
          country,
          addressType,
          generatedFullAddress,
          isPrimary,
        ]
      );

      res.json({
        success: true,
        message: 'Address updated successfully',
        data: result.rows[0],
      });
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/address-book/:id
// @desc    Delete an address
// @access  Private
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if address exists and belongs to user
    const checkResult = await query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // Delete address
    await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [id, req.user.id]);

    res.json({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   PATCH /api/address-book/:id/primary
// @desc    Set an address as primary
// @access  Private
router.patch('/:id/primary', async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if address exists and belongs to user
    const checkResult = await query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // Set this address as primary and unset others
    await transaction(async (client) => {
      // Unset all primary addresses
      await client.query(
        'UPDATE addresses SET is_primary = FALSE WHERE user_id = $1',
        [req.user.id]
      );

      // Set this address as primary
      const result = await client.query(
        'UPDATE addresses SET is_primary = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *',
        [id, req.user.id]
      );

      res.json({
        success: true,
        message: 'Primary address updated successfully',
        data: result.rows[0],
      });
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

