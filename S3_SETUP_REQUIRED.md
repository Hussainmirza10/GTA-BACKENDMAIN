# ⚠️ S3 Setup Required

## Problem
Your images are being saved as **local paths** (`/uploads/cars/...`) instead of **S3 URLs** (`https://bucket.s3.region.amazonaws.com/...`).

This means S3 uploads are **NOT enabled** or **NOT configured correctly**.

## Solution

### Step 1: Add AWS Credentials to `.env` File

Open `backend/.env` and add these lines:

```env
# AWS S3 Configuration
USE_S3=true
AWS_ACCESS_KEY_ID=your_aws_access_key_id
AWS_SECRET_ACCESS_KEY=your_aws_secret_access_key
AWS_REGION=eu-north-1
AWS_S3_BUCKET_NAME=your_bucket_name
AWS_S3_BASE_URL=https://your_bucket_name.s3.eu-north-1.amazonaws.com
```

**Important**: Replace `gta-autos-uploads` with your actual S3 bucket name if different.

### Step 2: Verify Configuration

Run the check script:
```bash
cd backend
node CHECK_S3_SETUP.js
```

This will show you:
- ✅ What's configured correctly
- ❌ What's missing
- 📝 What to add

### Step 3: Restart Backend Server

**CRITICAL**: After adding/updating `.env` file, you **MUST restart** the backend server for changes to take effect.

```bash
# Stop the current backend server (Ctrl+C)
# Then restart it
npm run dev
```

### Step 4: Check Server Logs

When the backend starts, you should see:
```
✅ S3 uploads are ENABLED
   Region: eu-north-1
   Bucket: gta-autos-uploads
✅ AWS S3 client initialized successfully
```

If you see:
```
⚠️  S3 uploads are DISABLED - using local storage
```

Then S3 is **NOT enabled** - check your `.env` file.

### Step 5: Test Image Upload

1. Create a new car through the dashboard
2. Check backend logs - you should see:
   ```
   📤 [S3] Uploading 3 files to S3: folder=sale-cars, category=sale
   ✅ [S3] Successfully uploaded to S3: https://...
   ```
3. Check database - images should be S3 URLs:
   ```json
   [
     "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image-123.jpg"
   ]
   ```

## Troubleshooting

### Images still saving as local paths?

1. **Check `.env` file exists** in `backend/` directory
2. **Verify `USE_S3=true`** (not `USE_S3=true ` with spaces)
3. **Restart backend server** after changing `.env`
4. **Check backend logs** for S3 upload messages
5. **Verify AWS credentials** are correct
6. **Check S3 bucket exists** and is accessible

### S3 Upload Errors?

Check backend logs for:
- `❌ [S3] Upload error: ...`
- Error details will show what's wrong

Common issues:
- **Invalid AWS credentials** → Check Access Key ID and Secret Key
- **Bucket doesn't exist** → Create bucket in AWS Console
- **Wrong region** → Make sure region matches bucket region
- **No permissions** → Check IAM user has S3 upload permissions

### Still Not Working?

1. Run `node CHECK_S3_SETUP.js` to verify configuration
2. Check backend server logs when uploading
3. Verify S3 bucket has public read access (for images to be viewable)
4. Check bucket policy allows uploads from your IAM user

## Expected Behavior

### ✅ When S3 is Enabled:
- Images upload to S3 first
- S3 URLs are returned: `https://bucket.s3.region.amazonaws.com/folder/image.jpg`
- S3 URLs are stored in database
- Images are accessible via S3 URLs

### ❌ When S3 is Disabled:
- Images save locally: `/uploads/cars/image.jpg`
- Local paths stored in database
- Images only accessible if backend serves static files

## Next Steps

1. ✅ Add AWS credentials to `.env`
2. ✅ Set `USE_S3=true`
3. ✅ Restart backend server
4. ✅ Test by creating a new car
5. ✅ Verify S3 URLs in database

