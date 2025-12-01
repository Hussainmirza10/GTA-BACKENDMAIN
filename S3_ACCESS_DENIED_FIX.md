# 🔒 S3 Access Denied - Complete Fix Guide

## Problem
You're getting `AccessDenied` error even after making the bucket public. This usually means:
1. Bucket policy is missing or incorrect
2. Objects were uploaded without public read permissions
3. Block public access settings weren't fully disabled

## Complete Fix Steps

### Step 1: Verify Block Public Access is OFF

1. Go to: https://s3.console.aws.amazon.com/s3/buckets/garagetunedautos-pictures?region=eu-north-1&tab=permissions
2. Scroll to **Block public access (bucket settings)**
3. Click **Edit**
4. **VERIFY ALL 4 BOXES ARE UNCHECKED**:
   - ☐ Block all public access
   - ☐ Block public access to buckets and objects granted through new access control lists (ACLs)
   - ☐ Block public access to buckets and objects granted through any access control lists (ACLs)
   - ☐ Block public access to buckets and objects granted through new public bucket or access point policies
   - ☐ Block public and cross-account access to buckets and objects through any public bucket or access point policies
5. If any are checked, **UNCHECK THEM ALL**
6. Click **Save changes**
7. Type `confirm` when prompted

### Step 2: Add/Update Bucket Policy

1. In **Permissions** tab, scroll to **Bucket policy**
2. Click **Edit**
3. **DELETE any existing policy** (if there is one)
4. Paste this **EXACT** policy:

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

**IMPORTANT**: 
- Replace `garagetunedautos-pictures` with your exact bucket name if different
- Make sure there are **NO TYPOS** in the bucket name
- The `/*` at the end is required

5. Click **Save changes**

### Step 3: Verify Policy Syntax

After saving, AWS will validate the policy. If there's an error:
- Check for typos in bucket name
- Make sure JSON is valid (no trailing commas)
- Ensure all quotes are correct

### Step 4: Check Object Permissions (Optional but Recommended)

For existing objects, you may need to make them public:

1. Go to your bucket: `garagetunedautos-pictures`
2. Navigate to a folder (e.g., `sale-cars/`)
3. Select an image
4. Go to **Permissions** tab
5. Under **Access control list (ACL)**, click **Edit**
6. Check **Read** for **Everyone (public access)**
7. Save

**OR** use this simpler approach - the bucket policy should handle it, but if not:

### Step 5: Test with a Simple URL

Try accessing this URL pattern:
```
https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/sale-cars/[filename]
```

If it still fails, the issue is definitely permissions.

### Step 6: Verify IAM User Permissions

Your IAM user needs these permissions:
- `s3:PutObject`
- `s3:GetObject` (for testing)
- `s3:ListBucket` (optional, for listing)

But the **bucket policy** handles public read access, not IAM.

### Step 7: Wait for Propagation

After making changes:
1. **Wait 2-5 minutes** for changes to propagate
2. Try accessing the URL again
3. Clear browser cache if needed

## Common Issues

### Issue 1: Bucket Policy Not Applied
**Symptom**: Policy saved but still getting AccessDenied

**Fix**:
- Check bucket name matches exactly (case-sensitive)
- Verify JSON syntax is valid
- Make sure `Resource` ends with `/*`

### Issue 2: Objects Not Public
**Symptom**: Bucket is public but objects aren't

**Fix**:
- Bucket policy should make all objects public
- If not, check object-level permissions
- Re-upload objects after fixing bucket policy

### Issue 3: CORS Error (Different Issue)
**Symptom**: Images load in browser but not in app

**Fix**:
- Add CORS configuration (see Step 3 in S3_PUBLIC_ACCESS_FIX.md)

## Verification Checklist

- [ ] All 4 "Block public access" boxes are UNCHECKED
- [ ] Bucket policy is added and saved
- [ ] Bucket name in policy matches exactly
- [ ] Policy JSON is valid (no syntax errors)
- [ ] Waited 2-5 minutes after changes
- [ ] Tested URL directly in browser
- [ ] Cleared browser cache

## Still Not Working?

If you've done all the above and still get AccessDenied:

1. **Check AWS Region**: Make sure you're configuring the bucket in `eu-north-1`
2. **Check Bucket Name**: Verify it's exactly `garagetunedautos-pictures`
3. **Try Different Browser**: Rule out browser cache issues
4. **Check CloudTrail**: See if there are permission errors in AWS logs
5. **Contact AWS Support**: If everything looks correct but still fails

## Quick Test

After configuring, test with this command (if you have AWS CLI):
```bash
aws s3api get-object-acl --bucket garagetunedautos-pictures --key sale-cars/test.jpg
```

Or test in browser:
```
https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/sale-cars/[any-image-name].jpg
```

If you see the image, permissions are correct. If you see XML error, permissions are still wrong.

