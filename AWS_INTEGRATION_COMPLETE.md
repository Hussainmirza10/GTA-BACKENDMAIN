# AWS S3 Integration - Setup Complete ✅

## What Has Been Done:

1. ✅ Installed AWS SDK packages (`@aws-sdk/client-s3`, `@aws-sdk/lib-storage`)
2. ✅ Created S3 configuration (`config/s3.js`)
3. ✅ Created S3 upload utility (`utils/s3Upload.js`)
4. ✅ Updated upload middleware to support S3 (`middleware/upload.js`)
5. ✅ Updated upload routes to return S3 URLs (`routes/upload.js`)
6. ✅ Created image helper utilities (`utils/imageHelper.js`)

## Next Steps:

### 1. Add AWS Credentials to Your `.env` File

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

**Important**: 
- Replace `gta-autos-uploads` with your actual S3 bucket name
- Region is set to `eu-north-1` (Stockholm, Sweden)

### 2. Create Your S3 Bucket

Follow the settings in `AWS_S3_SETUP.md` to create your bucket with:
- Public read access (for images to be viewable)
- CORS configuration (for frontend uploads)
- Proper bucket policy

### 3. Test the Integration

After adding credentials and creating the bucket:

1. Restart your backend server
2. Test upload endpoint: `POST /api/upload/image`
3. Check that the response contains an S3 URL

## How It Works:

### Upload Flow:
1. Frontend sends image to `/api/upload/image` or `/api/upload/images`
2. Multer receives file (stored in memory if S3 enabled, or disk if local)
3. If `USE_S3=true`, file is uploaded to S3
4. S3 returns public URL
5. URL is saved to database
6. Response includes the S3 URL

### Image Storage:
- **S3 URLs**: `https://gta-autos-uploads.s3.us-east-1.amazonaws.com/cars/image-123.jpg`
- **Local URLs**: `/uploads/cars/image-123.jpg` (if S3 disabled)

### Folder Structure in S3:
- `cars/` - Car images
- `products/` - Product images
- `blogs/` - Blog images
- `forum/` - Forum images
- `profile/` - Profile pictures
- `general/` - General uploads

## Features:

✅ Automatic S3 upload when `USE_S3=true`
✅ Falls back to local storage if S3 disabled
✅ Supports single and multiple image uploads
✅ Proper content-type detection
✅ Organized folder structure
✅ Public URLs for easy access

## Security Notes:

⚠️ **Important**: 
- Never commit `.env` file to git
- Keep AWS credentials secure
- Use IAM user (not root account) - ✅ You're using IAM user
- Rotate credentials periodically
- Use bucket policy to restrict access

## Troubleshooting:

### If uploads fail:
1. Check AWS credentials in `.env`
2. Verify bucket name matches
3. Check bucket region matches
4. Ensure bucket policy allows public read
5. Check CORS configuration
6. Verify IAM user has S3 permissions

### To disable S3 (use local storage):
Set `USE_S3=false` in `.env` or remove AWS credentials

