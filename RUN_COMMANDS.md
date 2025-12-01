# Backend Run Commands

## Quick Start Commands

### 1. Navigate to Backend Directory
```bash
cd backend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Create .env File
Create a `.env` file in the `backend` directory with these values:

```env
PORT=5000
NODE_ENV=development
API_URL=http://localhost:5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=GTA
DB_USER=postgres
DB_PASSWORD=hussain@123

JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_REFRESH_SECRET=your_super_secret_refresh_jwt_key_change_this_in_production
JWT_EXPIRE=7d
JWT_REFRESH_EXPIRE=30d

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=Garage Tuned Autos <noreply@gtautos.com>

STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

FRONTEND_URL=http://localhost:3033

UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
ALLOWED_IMAGE_TYPES=jpg,jpeg,png,webp,gif
```

### 4. Create Upload Directories
```bash
mkdir uploads
mkdir uploads\cars
mkdir uploads\products
mkdir uploads\blogs
mkdir uploads\forum
mkdir uploads\profile
mkdir uploads\general
```

Or in one command (Windows):
```bash
mkdir uploads\cars uploads\products uploads\blogs uploads\forum uploads\profile uploads\general
```

Or (Linux/Mac):
```bash
mkdir -p uploads/{cars,products,blogs,forum,profile,general}
```

### 5. Run Database Setup (if not done yet)
**Windows:**
```bash
setup-database.bat
```

**Or manually:**
```bash
set PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations\complete_schema.sql
```

**Linux/Mac:**
```bash
export PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations/complete_schema.sql
```

### 6. Start the Server

**Development Mode (with auto-reload):**
```bash
npm run dev
```

**Production Mode:**
```bash
npm start
```

## Complete Command Sequence

**Windows (PowerShell):**
```powershell
# 1. Navigate to backend
cd backend

# 2. Install dependencies
npm install

# 3. Create upload directories
mkdir uploads, uploads\cars, uploads\products, uploads\blogs, uploads\forum, uploads\profile, uploads\general

# 4. Set up database (if not done)
set PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations\complete_schema.sql

# 5. Create .env file (manually create with values above)

# 6. Start server
npm run dev
```

**Linux/Mac:**
```bash
# 1. Navigate to backend
cd backend

# 2. Install dependencies
npm install

# 3. Create upload directories
mkdir -p uploads/{cars,products,blogs,forum,profile,general}

# 4. Set up database (if not done)
export PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations/complete_schema.sql

# 5. Create .env file (manually create with values above)

# 6. Start server
npm run dev
```

## Verify Server is Running

Once started, you should see:
```
✅ Connected to PostgreSQL database
🚀 GTA Autos Backend running on port 5000
📝 Environment: development
🔗 API URL: http://localhost:5000
```

## Test the API

Open your browser or use curl:
```
http://localhost:5000/health
```

You should get:
```json
{
  "status": "OK",
  "message": "GTA Autos API is running"
}
```

## Common Issues

**Port already in use:**
- Change `PORT=5000` to another port (e.g., `PORT=5001`) in `.env`

**Database connection error:**
- Make sure PostgreSQL is running
- Verify database `GTA` exists
- Check connection details in `.env`

**Module not found:**
- Run `npm install` again

## Stop the Server

Press `Ctrl + C` in the terminal

