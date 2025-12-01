# Category (Sale/Rent) Implementation Guide

## What Was Changed

### 1. Database Schema
- Added `category` column to `cars` table
- Type: `VARCHAR(20)` with CHECK constraint: `category IN ('sale', 'rent')`
- Default: `'sale'`

### 2. Frontend Form
- Changed category options to show both "Sale" and "Rent" for all users
- Previously: Only "Sale" for regular users, only "Rent" for admins
- Now: Both options available to all users

### 3. Backend Endpoints

**Add Car (`POST /api/car/add`):**
- Accepts `category` field from request body
- Validates: Only 'sale' or 'rent' allowed
- Saves category to database

**Update Car (`PUT /api/car/update`):**
- Allows updating `category` field
- Validates: Only 'sale' or 'rent' allowed
- Users can update their own cars (not just admin)

**Get All Cars (`GET /api/car/getAll`):**
- Returns `category` field in response
- Category is included in `SELECT c.*` so it's automatically returned

**Get My Cars (`GET /api/car/my-cars`):**
- Returns `category` field in transformed response
- Maps `car.category` from database

**Get Car By ID (`POST /api/car/getById`):**
- Returns `category` field in transformed response

### 4. Garage Page Filtering
- Frontend filters cars by category:
  - "Buy" option → Shows cars with `category === 'sale'`
  - "Rent" option → Shows cars with `category === 'rent'`

## Database Migration Required

Run this SQL to add the category column to existing database:

```sql
-- Run this in your PostgreSQL database
ALTER TABLE cars 
ADD COLUMN IF NOT EXISTS category VARCHAR(20) DEFAULT 'sale' 
CHECK (category IN ('sale', 'rent'));

-- Update existing cars to have 'sale' as default
UPDATE cars SET category = 'sale' WHERE category IS NULL;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_cars_category ON cars(category);
```

Or run the migration file:
```bash
psql -h localhost -p 5432 -U postgres -d GTA -f migrations/add_category_to_cars.sql
```

## How It Works

1. **Adding a Car:**
   - User selects "Sale" or "Rent" checkbox
   - Category is saved to database when car is added
   - Default is 'sale' if not specified

2. **Viewing Cars in Garage:**
   - When user selects "Buy" → Shows only cars with `category = 'sale'`
   - When user selects "Rent" → Shows only cars with `category = 'rent'`

3. **Editing a Car:**
   - User can change category from "Sale" to "Rent" or vice versa
   - Category is updated in database

## Testing

1. **Add a car with "Sale" selected:**
   - Go to "Add Car"
   - Select "Sale"
   - Fill form and submit
   - Car should appear under "Buy" option on garage page

2. **Add a car with "Rent" selected:**
   - Go to "Add Car"
   - Select "Rent"
   - Fill form and submit
   - Car should appear under "Rent" option on garage page

3. **Edit a car:**
   - Change category from "Sale" to "Rent"
   - Save changes
   - Car should move from "Buy" to "Rent" section

## Files Modified

1. `backend/migrations/complete_schema.sql` - Added category column
2. `backend/migrations/add_category_to_cars.sql` - Migration script for existing DB
3. `backend/routes/car.js` - Updated add/update/get endpoints
4. `src/components/my-cars/add/add-new-car-form/stepper/add-car-details/index.js` - Show both Sale and Rent options
5. `src/components/my-cars/add/add-new-car-form/index.js` - Map category in add/update mutations



