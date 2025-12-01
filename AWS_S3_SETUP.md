# AWS S3 Bucket Configuration Guide

## Step 1: Create S3 Bucket

### Basic Settings:
- **Bucket Name**: `gta-autos-uploads` (or your preferred name - must be globally unique)
- **AWS Region**: `eu-north-1` (Stockholm, Sweden) - **IMPORTANT: Use this region**
- **Object Ownership**: **ACLs disabled (recommended)** or **Bucket owner preferred**

## Step 2: Block Public Access Settings

**IMPORTANT**: Configure based on your needs:

### Option A: Public Read Access (Recommended for images)
- ✅ **Block all public access**: **UNCHECKED** (allow public read)
- ✅ **Block public access to buckets and objects granted through new access control lists (ACLs)**: **UNCHECKED**
- ✅ **Block public access to buckets and objects granted through any access control lists (ACLs)**: **UNCHECKED**
- ✅ **Block public access to buckets and objects granted through new public bucket or access point policies**: **UNCHECKED**
- ✅ **Block public and cross-account access to buckets and objects through any public bucket or access point policies**: **UNCHECKED**

**Note**: This allows public read access so images can be displayed on your website.

### Option B: Private with Signed URLs (More Secure)
- ✅ **Block all public access**: **CHECKED** (all blocks enabled)
- Use pre-signed URLs for temporary access (more complex but more secure)

## Step 3: Bucket Policy (For Public Read Access)

If you chose Option A, add this bucket policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::gta-autos-uploads/*"
    }
  ]
}
```

**Replace `gta-autos-uploads` with your actual bucket name.**

## Step 4: CORS Configuration

Add this CORS configuration to allow uploads from your frontend:

```json
[
  {
    "AllowedHeaders": [
      "*"
    ],
    "AllowedMethods": [
      "GET",
      "PUT",
      "POST",
      "DELETE",
      "HEAD"
    ],
    "AllowedOrigins": [
      "http://localhost:3000",
      "http://localhost:3033",
      "https://yourdomain.com"
    ],
    "ExposeHeaders": [
      "ETag",
      "x-amz-server-side-encryption",
      "x-amz-request-id",
      "x-amz-id-2"
    ],
    "MaxAgeSeconds": 3000
  }
]
```

**Update `AllowedOrigins` with your actual frontend URLs.**

## Step 5: Versioning

- **Bucket Versioning**: **Disabled** (unless you need file versioning)
- This keeps costs down for image storage

## Step 6: Default Encryption

- **Server-side encryption**: **Enable**
- **Encryption type**: **Amazon S3 managed keys (SSE-S3)** (recommended for simplicity)
  - OR **AWS KMS** (more secure, additional cost)

## Step 7: Object Lock

- **Object Lock**: **Disabled** (not needed for images)

## Step 8: Lifecycle Rules (Optional but Recommended)

Create lifecycle rules to manage old files:

### Rule 1: Move old files to cheaper storage
- **Name**: `Move to Glacier after 90 days`
- **Status**: Enabled
- **Filter**: All objects
- **Transitions**:
  - Transition to **Glacier Flexible Retrieval** after **90 days**
  - Transition to **Glacier Deep Archive** after **365 days**

### Rule 2: Delete incomplete multipart uploads
- **Name**: `Delete incomplete multipart uploads`
- **Status**: Enabled
- **Filter**: All objects
- **Actions**: Delete incomplete multipart uploads after **7 days**

## Step 9: Request Metrics

- **Request metrics**: **Enabled** (helps monitor usage and costs)

## Step 10: Tags (Optional)

Add tags for organization:
- **Key**: `Project`, **Value**: `GTA-Autos`
- **Key**: `Environment**, **Value**: `Production` or `Development`

## Step 11: Access Control List (ACL)

If using ACLs:
- **Predefined ACL**: **Public-read** (for public images)
- OR **Private** (if using signed URLs)

## Step 12: Static Website Hosting

- **Static website hosting**: **Disabled** (not needed for API uploads)

## Step 13: Event Notifications (Optional)

You can set up notifications for:
- Object creation
- Object deletion
- Useful for triggering image processing or cleanup

## Step 14: Replication (Optional)

- **Replication**: **Disabled** (unless you need cross-region backup)

## Step 15: Transfer Acceleration (Optional)

- **Transfer Acceleration**: **Disabled** (enable if users upload from far regions)
- Adds cost but improves upload speed globally

## Recommended Folder Structure in S3:

```
gta-autos-uploads/
├── cars/
│   ├── car-12345-image1.jpg
│   └── car-12345-image2.jpg
├── products/
│   ├── product-67890-image1.jpg
│   └── product-67890-image2.jpg
├── blogs/
│   └── blog-11111-featured.jpg
├── forum/
│   └── forum-22222-image.jpg
├── profile/
│   └── user-33333-avatar.jpg
└── general/
    └── misc-image.jpg
```

## Security Best Practices:

1. **IAM User for Backend**:
   - Create a dedicated IAM user (NOT root account)
   - Attach policy with only necessary permissions:
     ```json
     {
       "Version": "2012-10-17",
       "Statement": [
         {
           "Effect": "Allow",
           "Action": [
             "s3:PutObject",
             "s3:GetObject",
             "s3:DeleteObject",
             "s3:ListBucket"
           ],
           "Resource": [
             "arn:aws:s3:::gta-autos-uploads",
             "arn:aws:s3:::gta-autos-uploads/*"
           ]
         }
       ]
     }
     ```
   - Generate Access Key ID and Secret Access Key
   - Store securely in backend `.env` file

2. **Bucket Policy** (for public read):
   - Only allow `s3:GetObject` for public
   - Never allow `s3:PutObject` or `s3:DeleteObject` for public

3. **File Size Limits**:
   - Enforce in your backend (already set to 5MB)
   - Consider adding S3 bucket policy to limit object size

4. **Content-Type Validation**:
   - Your backend already filters file types
   - Consider adding S3 bucket policy to restrict content types

## Cost Optimization:

1. **Storage Class**: Use **Standard** for frequently accessed images
2. **Lifecycle Rules**: Move old images to cheaper storage (Glacier)
3. **Delete Unused Files**: Implement cleanup for orphaned images
4. **Compression**: Compress images before upload (reduce storage costs)
5. **CDN**: Consider CloudFront for faster image delivery (optional)

## Next Steps:

After creating the bucket with these settings:
1. Create IAM user with S3 access
2. Get Access Key ID and Secret Access Key
3. Update backend `.env` file with AWS credentials
4. Install AWS SDK in backend: `npm install @aws-sdk/client-s3`
5. Update upload middleware to use S3 instead of local storage

