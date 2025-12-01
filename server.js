require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const carRoutes = require('./routes/car');
const productRoutes = require('./routes/product');
const orderRoutes = require('./routes/order');
const categoryRoutes = require('./routes/category');
const attributeRoutes = require('./routes/attribute');
const blogRoutes = require('./routes/blog');
const blogCommentRoutes = require('./routes/blogComment');
const forumRoutes = require('./routes/forum');
const videoRoutes = require('./routes/video');
const serviceRoutes = require('./routes/service');
const adRoutes = require('./routes/ad');
const shippingRoutes = require('./routes/shipping');
const taxRoutes = require('./routes/tax');
const couponRoutes = require('./routes/coupon');
const quoteRoutes = require('./routes/quote');
const addressBookRoutes = require('./routes/addressBook');
const uploadRoutes = require('./routes/upload');
const postexRoutes = require('./routes/postex');

// Import middleware
const { errorHandler } = require('./middleware/errorHandler');
const { swaggerUi, swaggerSpec } = require('./config/swagger');

const app = express();

// Security middleware
app.use(helmet());
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// CORS configuration - Allow both ports for development
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3033',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Type', 'Content-Length']
}));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Swagger API Documentation
app.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'GTA Autos API Documentation',
}));

// Swagger JSON endpoint
app.get('/swagger.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'GTA Autos API is running' });
});

// Database connection test
app.get('/api/test-db', async (req, res) => {
  try {
    const { query } = require('./config/database');
    await query('SELECT NOW()');
    res.json({ 
      success: true, 
      message: 'Database connection successful',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Database test error:', error);
    res.status(503).json({ 
      success: false, 
      message: 'Database connection error. Please ensure PostgreSQL is running and the database is configured correctly.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// API Routes
app.use('/api/user', authRoutes); // Auth routes (register, login, etc.)
app.use('/api/user', userRoutes); // User routes (profile, favorites, etc.)
app.use('/api/car', carRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/categories/attributes', attributeRoutes); // Attributes under categories - must be before category routes
app.use('/api/categories', categoryRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/blog-comments', blogCommentRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/quotes', quoteRoutes);
app.use('/api/address-book', addressBookRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/postex', postexRoutes);

// 404 handler (before error handler)
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: `Route not found: ${req.method} ${req.originalUrl}` 
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 GTA Autos Backend running on port ${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 API URL: http://localhost:${PORT}`);
});

module.exports = app;

