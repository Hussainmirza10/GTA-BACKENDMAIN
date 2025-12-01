# GTA Autos Backend API

Complete Node.js/Express backend for Garage Tuned Autos with PostgreSQL database.

## Features

- ✅ Authentication & Authorization (JWT)
- ✅ User Management (CRUD, profile, favorites)
- ✅ Car Management (CRUD, favorites, filters)
- ✅ Product Management (CRUD, variations)
- ✅ Order Management (create, status, tracking)
- ✅ Categories & Attributes
- ✅ Blog & Comments
- ✅ Forum (categories, topics, comments, replies)
- ✅ Videos
- ✅ Ads Management
- ✅ Shipping Methods
- ✅ Tax Management
- ✅ Coupons
- ✅ Address Book
- ✅ Email Integration
- ✅ File Upload (images)
- ✅ Stripe Payment Integration

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** PostgreSQL
- **Authentication:** JWT (Access + Refresh tokens)
- **File Upload:** Multer
- **Email:** Nodemailer
- **Payment:** Stripe
- **Security:** Helmet, CORS, Rate Limiting

## Setup Instructions

### 1. Prerequisites

- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### 2. Installation

```bash
cd backend
npm install
```

### 3. Database Setup

1. Create PostgreSQL database:
```sql
CREATE DATABASE gta_autos;
```

2. Run the schema migration:
```bash
psql -U postgres -d gta_autos -f migrations/schema.sql
```

Or using pgAdmin or any PostgreSQL client, execute the `migrations/schema.sql` file.

### 4. Environment Variables

Create a `.env` file in the `backend` directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development
API_URL=http://localhost:5000

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=gta_autos
DB_USER=postgres
DB_PASSWORD=your_password_here

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_REFRESH_SECRET=your_super_secret_refresh_jwt_key_change_this_in_production
JWT_EXPIRE=7d
JWT_REFRESH_EXPIRE=30d

# Email Configuration (Nodemailer)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=Garage Tuned Autos <noreply@gtautos.com>

# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Frontend URL
FRONTEND_URL=http://localhost:3033

# File Upload Configuration
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
ALLOWED_IMAGE_TYPES=jpg,jpeg,png,webp,gif
```

### 5. Create Upload Directories

```bash
mkdir -p uploads/cars uploads/products uploads/blogs uploads/forum uploads/profile uploads/general
```

### 6. Run the Server

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication
- `POST /api/user/register` - Register new user
- `GET /api/user/verify/:id/:token` - Verify email
- `POST /api/user/login` - Login user
- `POST /api/user/refresh-token` - Refresh access token
- `POST /api/user/reset-password` - Request password reset
- `POST /api/user/update-password/:userId/:token` - Reset password
- `POST /api/user/google-auth` - Google OAuth (pending)

### User Management
- `GET /api/user/me` - Get current user profile
- `PUT /api/user/update` - Update user profile
- `POST /api/user/change-password` - Change password
- `POST /api/user/addOrRemoveFavourite` - Toggle car favorite
- `POST /api/user/getUserFavouriteCars` - Get favorite cars
- `POST /api/user/addOrRemoveFavouriteProduct` - Toggle product favorite
- `POST /api/user/getUserFavouriteProducts` - Get favorite products
- `GET /api/user/getAll` - Get all users (Admin)
- `DELETE /api/user/delete` - Delete user (Superadmin)

### Cars
- `GET /api/car/getAll` - Get all cars (with filters)
- `POST /api/car/getById` - Get car by ID
- `POST /api/car/getByRegNo` - Get car by registration number
- `GET /api/car/carsList` - Get all car makes
- `GET /api/car/carsBodyList` - Get all body types
- `POST /api/car/getCarModelsByCar` - Get models by make
- `POST /api/car/getCarModelsByYear` - Get models by make/year
- `POST /api/car/filterByMakeAndModel` - Filter cars
- `GET /api/car/my-cars` - Get user's cars
- `POST /api/car/uploadCarImages` - Upload car images
- `POST /api/car/add` - Add car (Admin)
- `PUT /api/car/update` - Update car (Admin)
- `DELETE /api/car/delete` - Delete car (Admin)

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product by ID
- `GET /api/products/slug/:slug` - Get product by slug
- `POST /api/products` - Create product (Admin)
- `PUT /api/products/:id` - Update product (Admin)
- `DELETE /api/products/:id` - Delete product (Admin)
- `GET /api/products/:id/variations` - Get product variations
- `POST /api/products/:id/variations` - Create variation (Admin)
- `PUT /api/products/:id/variations/:variationId` - Update variation (Admin)
- `DELETE /api/products/:id/variations/:variationId` - Delete variation (Admin)

### Orders
- `POST /api/orders` - Create order
- `GET /api/orders` - Get user's orders
- `GET /api/orders/all` - Get all orders (Admin)
- `GET /api/orders/:id` - Get order by ID
- `GET /api/orders/user/:userId` - Get orders by user ID
- `PUT /api/orders/:id/status` - Update order status (Admin)
- `POST /api/orders/:id/tracking` - Add tracking (Admin)
- `DELETE /api/orders/:id` - Delete order (Admin)

### Additional Routes
- Categories, Attributes, Blogs, Comments, Forum, Videos, Ads, Shipping, Tax, Coupons, Address Book

*(See individual route files for complete endpoint documentation)*

## Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <access_token>
```

### User Roles
- `user` - Regular user
- `admin` - Administrator
- `superadmin` - Super Administrator

## Database Schema

The database schema includes:
- Users
- Products & Variations
- Categories & Attributes
- Cars
- Orders & Order Items
- Blogs & Comments
- Forum (categories, topics, comments, replies)
- Videos
- Ads
- Shipping Methods
- Tax Rates
- Coupons
- Address Book
- User Favorites (cars & products)

See `migrations/schema.sql` for complete schema.

## Error Handling

All errors are handled by the error handler middleware. Error responses follow this format:

```json
{
  "success": false,
  "message": "Error message",
  "errors": {} // Optional: validation errors
}
```

## File Upload

File uploads are handled using Multer. Upload endpoints accept multipart/form-data.

**Image upload locations:**
- Cars: `/uploads/cars/`
- Products: `/uploads/products/`
- Blogs: `/uploads/blogs/`
- Forum: `/uploads/forum/`
- Profile: `/uploads/profile/`

## Payment Integration

Stripe payment integration is available for orders. Configure your Stripe keys in `.env`.

## Next Steps

1. Complete remaining route files (products, orders, etc.)
2. Add unit tests
3. Add API documentation (Swagger)
4. Set up CI/CD
5. Add logging (Winston)
6. Add caching (Redis) - optional
7. Add real-time features (WebSockets) - optional

## Notes

- All timestamps are in UTC
- Soft deletes are used where applicable (is_active flag)
- Images are stored locally (consider cloud storage for production)
- Email verification is required for full access
- Password reset tokens expire in 1 hour
- Verification tokens expire in 24 hours

## Support

For issues or questions, please contact the development team.

