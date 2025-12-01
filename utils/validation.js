const { body, param, query, validationResult } = require('express-validator');

// Validation error handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: errors.array(),
    });
  }
  next();
};

// Common validation rules
const emailValidation = body('email')
  .isEmail()
  .normalizeEmail()
  .withMessage('Please provide a valid email address');

const passwordValidation = body('password')
  .isLength({ min: 6 })
  .withMessage('Password must be at least 6 characters long')
  .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
  .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number');

const nameValidation = body('name')
  .trim()
  .notEmpty()
  .withMessage('Name is required')
  .isLength({ min: 2, max: 100 })
  .withMessage('Name must be between 2 and 100 characters');

const phoneValidation = body('phone')
  .optional()
  .matches(/^[0-9+\-\s()]+$/)
  .withMessage('Please provide a valid phone number');

const idParamValidation = param('id')
  .notEmpty()
  .withMessage('ID parameter is required')
  .isUUID()
  .withMessage('Invalid ID format');

// Auth validations
const registerValidation = [
  nameValidation,
  emailValidation,
  passwordValidation,
  phoneValidation,
  handleValidationErrors,
];

const loginValidation = [
  emailValidation,
  body('password').notEmpty().withMessage('Password is required'),
  handleValidationErrors,
];

const forgotPasswordValidation = [
  emailValidation,
  handleValidationErrors,
];

const resetPasswordValidation = [
  body('password').notEmpty().withMessage('New password is required'),
  passwordValidation,
  body('token').notEmpty().withMessage('Reset token is required'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  emailValidation,
  passwordValidation,
  nameValidation,
  phoneValidation,
  idParamValidation,
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
};

