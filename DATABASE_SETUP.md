# Database Setup Instructions

## Your Database Connection
- **Server:** localhost
- **Database:** GTA
- **Port:** 5432
- **User:** postgres
- **Password:** hussain@123

## Quick Setup

### Option 1: Using the Setup Script (Recommended)

**Windows:**
```bash
cd backend
setup-database.bat
```

**Linux/Mac:**
```bash
cd backend
chmod +x setup-database.sh
./setup-database.sh
```

### Option 2: Using psql Command Line

**Windows (PowerShell/CMD):**
```bash
cd backend
set PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations\complete_schema.sql
```

**Linux/Mac:**
```bash
cd backend
export PGPASSWORD=hussain@123
psql -h localhost -p 5432 -U postgres -d GTA -f migrations/complete_schema.sql
```

### Option 3: Using pgAdmin or DBeaver

1. Open pgAdmin or DBeaver
2. Connect to your PostgreSQL server (localhost:5432)
3. Connect to database `GTA` with user `postgres`
4. Open the file `backend/migrations/complete_schema.sql`
5. Execute the entire script

## What Gets Created

The script creates:

✅ **Tables:**
- users
- categories
- attributes
- products
- product_variations
- cars
- user_favorite_cars
- user_favorite_products
- addresses
- shipping_methods
- tax_rates
- coupons
- orders
- order_items
- blogs
- blog_comments
- forum_categories
- forum_topics
- forum_comments
- forum_replies
- videos
- ads

✅ **Functions:**
- `update_updated_at_column()` - Auto-update timestamps
- `generate_order_number()` - Generate unique order numbers
- `calculate_order_total()` - Calculate order totals
- `is_product_in_stock()` - Check product stock
- `calculate_shipping_cost()` - Calculate shipping costs
- `calculate_tax()` - Calculate tax amounts
- `calculate_coupon_discount()` - Calculate coupon discounts
- `search_products()` - Search products
- `search_cars()` - Search cars
- `increment_views()` - Increment view counts

✅ **Procedures:**
- `process_order()` - Complete order processing with stock updates
- `update_order_status()` - Update order status with notes

✅ **Triggers:**
- Auto-update `updated_at` timestamps on all tables
- Auto-update forum topic counts
- Auto-update forum category counts

✅ **Indexes:**
- Performance indexes on all important columns
- Full-text search indexes
- Foreign key indexes

## Verify Installation

After running the script, verify it worked:

```sql
-- Check if tables were created
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- Check if functions were created
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_type = 'FUNCTION'
ORDER BY routine_name;

-- Check user count (should be 0)
SELECT COUNT(*) FROM users;
```

## Environment Variables

Your `.env` file should have:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=GTA
DB_USER=postgres
DB_PASSWORD=hussain@123
```

## Troubleshooting

**Error: database "GTA" does not exist**
```sql
CREATE DATABASE GTA;
```

**Error: permission denied**
- Make sure user `postgres` has permissions
- Try connecting as superuser

**Error: relation already exists**
- The tables already exist - this is OK
- The script uses `CREATE TABLE IF NOT EXISTS` so it's safe to run multiple times

**Error: function already exists**
- Functions are replaced with `CREATE OR REPLACE FUNCTION`
- Safe to run multiple times

## Next Steps

After database setup:

1. ✅ Database is ready
2. ✅ Update `.env` file with connection details
3. ✅ Start the backend server: `npm run dev`
4. ✅ Test connection: Check logs for "✅ Connected to PostgreSQL database"

## Default Data (Optional)

The schema includes commented sections for default data. Uncomment in `complete_schema.sql` if you want:
- Default admin user
- Default shipping methods
- Default tax rate

**Note:** Change default admin password after first login!

