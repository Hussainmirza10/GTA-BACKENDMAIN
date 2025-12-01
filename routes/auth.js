const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { sendEmail, emailTemplates } = require('../config/email');
const {
  generateAccessToken,
  generateRefreshToken,
  generateVerificationToken,
  generatePasswordResetToken,
  verifyToken,
} = require('../utils/jwt');
const { authenticate, isAdmin, isSuperAdmin } = require('../middleware/auth');
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
} = require('../utils/validation');

const router = express.Router();

// @route   POST /api/user/register
// @desc    Register a new user
// @access  Public
router.post('/register', registerValidation, async (req, res, next) => {
  try {
    const { email, password, name, phone } = req.body;

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Generate verification token
    const userId = uuidv4();
    const verificationToken = generateVerificationToken(userId);

    // Create user
    const result = await query(
      `INSERT INTO users (id, email, password, name, phone, verification_token, role)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, email, name, phone, role, is_verified, is_active, created_at`,
      [
        userId,
        email.toLowerCase(),
        hashedPassword,
        name,
        phone || null,
        verificationToken,
        'user',
      ]
    );

    const user = result.rows[0];

    // Send verification email
    const verificationLink = `${process.env.FRONTEND_URL || 'http://localhost:3033'}/verify/${userId}/${verificationToken}`;
    
    // Only send email if email is configured
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const emailResult = await sendEmail(
        user.email,
        emailTemplates.welcome(user.name, verificationLink).subject,
        emailTemplates.welcome(user.name, verificationLink).html
      );

      if (!emailResult.success) {
        console.error('❌ Failed to send verification email:', emailResult.error);
        // Log the verification link for development
        console.log('📧 Verification link (for development):', verificationLink);
      }
    } else {
      // Development mode: Log verification link if email not configured
      console.log('⚠️  Email service not configured. Skipping email send.');
      console.log('📧 Verification link (for development):', verificationLink);
      console.log('📧 User ID:', userId);
      console.log('📧 Verification Token:', verificationToken);
    }

    res.status(201).json({
      success: true,
      message: process.env.EMAIL_USER && process.env.EMAIL_PASS
        ? 'User registered successfully. Please check your email to verify your account.'
        : 'User registered successfully. Verification email not sent (email service not configured).',
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          role: user.role,
          isVerified: user.is_verified,
        },
        // Include verification link in development mode
        ...(process.env.NODE_ENV === 'development' && !process.env.EMAIL_USER && {
          verificationLink,
          userId,
          verificationToken,
        }),
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/user/verify/:id/:token
// @desc    Verify user email
// @access  Public
router.get('/verify/:id/:token', async (req, res, next) => {
  try {
    const { id, token } = req.params;

    // Verify token
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification token',
      });
    }

    if (decoded.userId !== id || decoded.type !== 'verification') {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token',
      });
    }

    // Update user
    const result = await query(
      `UPDATE users 
       SET is_verified = TRUE, verification_token = NULL 
       WHERE id = $1 AND verification_token = $2
       RETURNING id, email, name, is_verified`,
      [id, token]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found or already verified',
      });
    }

    res.json({
      success: true,
      message: 'Email verified successfully',
      data: {
        user: result.rows[0],
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/login
// @desc    Login user
// @access  Public
router.post('/login', loginValidation, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user
    const result = await query(
      'SELECT id, email, password, name, phone, role, is_verified, is_active FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const user = result.rows[0];

    // Check if user is active
    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    // Save refresh token
    await query(
      'UPDATE users SET refresh_token = $1 WHERE id = $2',
      [refreshToken, user.id]
    );

    // Return response in format expected by frontend
    // Frontend expects: { success: true, user: {...}, accessToken: "...", refreshToken: "..." }
    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
        isVerified: user.is_verified,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/refresh-token
// @desc    Refresh access token
// @access  Public
router.post('/refresh-token', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required',
      });
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = verifyToken(refreshToken, true);
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token',
      });
    }

    if (decoded.type !== 'refresh') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token type',
      });
    }

    // Verify token in database
    const result = await query(
      'SELECT id, is_active FROM users WHERE id = $1 AND refresh_token = $2',
      [decoded.userId, refreshToken]
    );

    if (result.rows.length === 0 || !result.rows[0].is_active) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    // Generate new access token
    const accessToken = generateAccessToken(decoded.userId);
    const newRefreshToken = generateRefreshToken(decoded.userId);

    // Update refresh token in database
    await query(
      'UPDATE users SET refresh_token = $1 WHERE id = $2',
      [newRefreshToken, decoded.userId]
    );

    // Return response in format expected by frontend
    // Frontend expects: { success: true, accessToken: "...", refreshToken: "..." }
    res.json({
      success: true,
      message: 'Token refreshed successfully',
      accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/reset-password
// @desc    Request password reset
// @access  Public
router.post('/reset-password', forgotPasswordValidation, async (req, res, next) => {
  try {
    const { email } = req.body;

    const result = await query(
      'SELECT id, name, email FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      // Don't reveal if email exists
      return res.json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent.',
      });
    }

    const user = result.rows[0];

    // Generate reset token
    const resetToken = generatePasswordResetToken(user.id);
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Save reset token
    await query(
      'UPDATE users SET password_reset_token = $1, password_reset_expires = $2 WHERE id = $3',
      [resetToken, resetExpires, user.id]
    );

    // Send reset email
    const resetLink = `${process.env.FRONTEND_URL}/reset-password/${user.id}/${resetToken}`;
    await sendEmail(
      user.email,
      emailTemplates.resetPassword(user.name, resetLink).subject,
      emailTemplates.resetPassword(user.name, resetLink).html
    );

    res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/update-password/:userId/:token
// @desc    Update password with reset token
// @access  Public
router.post('/update-password/:userId/:token', resetPasswordValidation, async (req, res, next) => {
  try {
    const { userId, token } = req.params;
    const { password } = req.body;

    // Verify token
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    if (decoded.userId !== userId || decoded.type !== 'password-reset') {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset token',
      });
    }

    // Check if token exists and is not expired
    const result = await query(
      `SELECT id FROM users 
       WHERE id = $1 
       AND password_reset_token = $2 
       AND password_reset_expires > NOW()`,
      [userId, token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Update password and clear reset token
    await query(
      `UPDATE users 
       SET password = $1, password_reset_token = NULL, password_reset_expires = NULL 
       WHERE id = $2`,
      [hashedPassword, userId]
    );

    res.json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/google-auth
// @desc    Google OAuth authentication
// @access  Public
router.post('/google-auth', async (req, res, next) => {
  try {
    // This endpoint would integrate with Google OAuth
    // For now, return a placeholder response
    // You'll need to implement Google OAuth verification here
    
    res.status(501).json({
      success: false,
      message: 'Google OAuth integration pending',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/user/register-admin
// @desc    Register a new admin (Superadmin only)
// @access  Private (Superadmin)
router.post('/register-admin', authenticate, isSuperAdmin, registerValidation, async (req, res, next) => {
  try {
    const { email, password, name, phone, role = 'admin' } = req.body;

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create admin user (auto-verified)
    const userId = uuidv4();
    const result = await query(
      `INSERT INTO users (id, email, password, name, phone, role, is_verified)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id, email, name, phone, role, is_verified, created_at`,
      [
        userId,
        email.toLowerCase(),
        hashedPassword,
        name,
        phone || null,
        role === 'superadmin' ? 'superadmin' : 'admin',
      ]
    );

    const user = result.rows[0];

    res.status(201).json({
      success: true,
      message: 'Admin user created successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          role: user.role,
          isVerified: user.is_verified,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

