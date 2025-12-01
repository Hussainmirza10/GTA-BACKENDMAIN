# 🔒 S3 Access Denied Error - Fix Guide

## Problem
You're getting `AccessDenied` error when trying to access images from S3. This means your S3 bucket doesn't have public read access configured.

## Solution: Configure S3 Bucket for Public Read Access

### Step 1: Disable Block Public Access

1. Go to AWS S3 Console: https://s3.console.aws.amazon.com/s3/buckets/garagetunedautos-pictures?region=eu-north-1
2. Click on your bucket: `garagetunedautos-pictures`
3. Go to **Permissions** tab
4. Scroll down to **Block public access (bucket settings)**
5. Click **Edit**
6. **UNCHECK ALL 4 BOXES**:
   - ✅ Uncheck: "Block all public access"
   - ✅ Uncheck: "Block public access to buckets and objects granted through new access control lists (ACLs)"
   - ✅ Uncheck: "Block public access to buckets and objects granted through any access control lists (ACLs)"
   - ✅ Uncheck: "Block public access to buckets and objects granted through new public bucket or access point policies"
   - ✅ Uncheck: "Block public and cross-account access to buckets and objects through any public bucket or access point policies"
7. Click **Save changes**
8. Type `confirm` when prompted

### Step 2: Add Bucket Policy

1. Still in the **Permissions** tab
2. Scroll to **Bucket policy**
3. Click **Edit**
4. Paste this policy (replace `garagetunedautos-pictures` with your bucket name if different):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::garagetunedautos-pictures/*"
    }
  ]
}
```

5. Click **Save changes**

### Step 3: Verify CORS Configuration

1. Still in the **Permissions** tab
2. Scroll to **Cross-origin resource sharing (CORS)**
3. Click **Edit**
4. Paste this CORS configuration:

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

5. Replace `https://yourdomain.com` with your actual domain
6. Click **Save changes**

### Step 4: Test Access

After configuring:

1. Try accessing an image URL directly in browser:
   ```
   https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/sale-cars/download-(1)-1764092868819-31904063-0.jpg
   ```

2. You should see the image, not an XML error

3. If you still get AccessDenied:
   - Wait a few minutes (S3 changes can take time to propagate)
   - Check that you unblocked ALL public access settings
   - Verify the bucket policy is saved correctly
   - Check that the bucket name in the policy matches exactly

## Important Notes

⚠️ **Security Warning**: 
- Public read access means anyone with the URL can view your images
- This is normal for image hosting, but be aware
- Don't store sensitive files in this bucket
- Consider using CloudFront CDN for better performance and security

✅ **Best Practices**:
- Use CloudFront in front of S3 for better performance
- Set up lifecycle policies to manage old files
- Monitor bucket access through CloudTrail

## Troubleshooting

### Still Getting AccessDenied?

1. **Check IAM User Permissions**:
   - Your IAM user needs `s3:PutObject` permission
   - But bucket policy handles public read access

2. **Verify Bucket Name**:
   - Make sure bucket name in policy matches exactly
   - Check for typos or extra spaces

3. **Check Object-Level Permissions**:
   - Objects uploaded should be publicly readable
   - Our code doesn't set ACL (uses bucket policy instead)

4. **Wait for Propagation**:
   - S3 changes can take 1-5 minutes to propagate
   - Try again after a few minutes

5. **Test with AWS CLI**:
   ```bash
   aws s3api get-object-acl --bucket garagetunedautos-pictures --key sale-cars/test.jpg
   ```

## After Fixing

Once public access is configured:
1. ✅ Images will load in browser
2. ✅ Images will display on your website
3. ✅ No more AccessDenied errors

