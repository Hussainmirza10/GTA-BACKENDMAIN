# Backend Setup Guide

## Quick Start

1. **Install Dependencies**
```bash
cd backend
npm install
```

2. **Create Database**
```sql
CREATE DATABASE GTA;
```

3. **Run Schema Migration**
```bash
psql -U postgres -d GTA -f migrations/complete_schema.sql
```

4. **Configure Environment**
Create a `.env` file in the `backend` directory (see `.env.example` template in README.md)

5. **Create Upload Directories**
```bash
mkdir -p uploads/cars uploads/products uploads/blogs uploads/forum uploads/profile uploads/general
```

6. **Start Server**
```bash
# Development
npm run dev

# Production
npm start
```

## What's Complete

✅ **Core Infrastructure**
- Express.js server setup
- PostgreSQL database configuration
- Authentication middleware (JWT)
- Error handling middleware
- File upload middleware (Multer)
- Email service (Nodemailer)
- Validation utilities

✅ **Database Schema**
- Complete PostgreSQL schema with all tables
- Indexes for performance
- Triggers for updated_at timestamps
- Foreign key constraints

✅ **Fully Implemented Routes**
- Authentication (register, login, verify, password reset)
- User management (profile, favorites, admin operations)
- Car CRUD (create, read, update, delete, filters, favorites)
- Product CRUD (with variations support)
- Order management (create, status updates, tracking)
- Category & Attribute management
- File upload endpoints

✅ **Partially Implemented Routes** (Stub files with basic functionality)
- Shipping methods
- Tax rates
- Coupons
- Address book
- Blogs
- Blog comments
- Forum (categories, topics, comments, replies)
- Videos
- Ads

## What Needs to be Completed

See `ROUTES_TODO.md` for detailed specifications of remaining routes to implement.

## Environment Variables Required

```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=GTA
DB_USER=postgres
DB_PASSWORD=hussain@123
JWT_SECRET=your_secret_key
JWT_REFRESH_SECRET=your_refresh_secret
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
STRIPE_SECRET_KEY=your_stripe_key
FRONTEND_URL=http://localhost:3033
UPLOAD_DIR=./uploads
```

## Testing Endpoints

Use Postman or curl to test endpoints:

```bash
# Health check
curl http://localhost:5000/health

# Register user
curl -X POST http://localhost:5000/api/user/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123","name":"Test User"}'

# Login
curl -X POST http://localhost:5000/api/user/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123"}'
```

## Next Steps

1. Complete remaining route implementations (see ROUTES_TODO.md)
2. Add comprehensive validation
3. Add unit tests
4. Add API documentation (Swagger)
5. Set up database seeding
6. Configure production environment
7. Set up CI/CD pipeline

## Troubleshooting

**Database Connection Error:**
- Check PostgreSQL is running
- Verify database credentials in .env
- Ensure database `gta_autos` exists

**Port Already in Use:**
- Change PORT in .env
- Kill process using port 5000

**File Upload Errors:**
- Ensure upload directories exist
- Check file permissions
- Verify MAX_FILE_SIZE in .env

**Authentication Errors:**
- Verify JWT_SECRET is set in .env
- Check token expiration settings
- Ensure user is verified (for protected routes)

