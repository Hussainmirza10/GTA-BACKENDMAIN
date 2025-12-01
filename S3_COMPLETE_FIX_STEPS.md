# 🔧 Complete S3 Access Denied Fix - Step by Step

## ⚠️ CRITICAL: Follow These Steps EXACTLY

If you're still getting `AccessDenied` after making the bucket public, follow these steps **IN ORDER**:

---

## Step 1: Check Object Ownership Settings

**This is often the issue!**

1. Go to: https://s3.console.aws.amazon.com/s3/buckets/garagetunedautos-pictures?region=eu-north-1&tab=permissions
2. Scroll to **Object Ownership**
3. Click **Edit**
4. You should see one of these options:
   - **ACLs disabled (Bucket owner enforced)** ← **USE THIS** (Recommended)
   - **ACLs enabled**

### If "ACLs disabled (Bucket owner enforced)":
- ✅ This is correct
- You **MUST use bucket policy** (ACLs won't work)
- Skip to Step 2

### If "ACLs enabled":
- You can use either ACLs or bucket policy
- But bucket policy is still recommended
- Continue to Step 2

---

## Step 2: Disable ALL Block Public Access Settings

1. In **Permissions** tab, find **Block public access (bucket settings)**
2. Click **Edit**
3. **VERIFY ALL 4 BOXES ARE UNCHECKED**:
   ```
   ☐ Block all public access
   ☐ Block public access to buckets and objects granted through new access control lists (ACLs)
   ☐ Block public access to buckets and objects granted through any access control lists (ACLs)
   ☐ Block public access to buckets and objects granted through new public bucket or access point policies
   ☐ Block public and cross-account access to buckets and objects through any public bucket or access point policies
   ```
4. If ANY are checked, **UNCHECK THEM ALL**
5. Click **Save changes**
6. Type `confirm` when prompted
7. **WAIT 30 SECONDS** for changes to apply

---

## Step 3: Add/Update Bucket Policy

1. Still in **Permissions** tab
2. Scroll to **Bucket policy**
3. Click **Edit**
4. **DELETE any existing policy** (select all, delete)
5. Copy and paste this **EXACT** policy:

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

6. **VERIFY**:
   - Bucket name is exactly: `garagetunedautos-pictures`
   - No extra spaces
   - JSON is valid (no trailing commas)
   - The `/*` at the end is present

7. Click **Save changes**
8. If you see a warning about public access, click **Save anyway**

---

## Step 4: Verify Policy Was Saved

1. After saving, you should see the policy displayed
2. If you see an error, check:
   - Bucket name spelling
   - JSON syntax
   - No extra characters

---

## Step 5: Test with a Known Image

1. Go to your bucket: https://s3.console.aws.amazon.com/s3/buckets/garagetunedautos-pictures?region=eu-north-1&prefix=sale-cars/
2. Click on any image file
3. Copy the **Object URL** (it should look like):
   ```
   https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/sale-cars/filename.jpg
   ```
4. Open this URL in a **NEW BROWSER TAB** (or incognito window)
5. You should see the image, NOT an XML error

---

## Step 6: If Still Getting AccessDenied

### Option A: Try Adding List Permission (Sometimes Helps)

Update your bucket policy to include `s3:ListBucket`:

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
    },
    {
      "Sid": "PublicListBucket",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::garagetunedautos-pictures"
    }
  ]
}
```

**Note**: The second statement has NO `/*` at the end (it's for the bucket itself, not objects)

### Option B: Check Region

1. Make sure you're configuring the bucket in **eu-north-1** region
2. The URL should be: `https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/...`
3. If you see a different region in the URL, that's the problem

### Option C: Re-upload an Image

Sometimes existing objects need to be re-uploaded after policy changes:

1. Delete an old image from S3
2. Upload a new car image through your app
3. Try accessing the new image URL

---

## Step 7: Wait for Propagation

After making changes:
1. **Wait 2-5 minutes** (S3 changes can take time)
2. **Clear browser cache** (Ctrl+Shift+Delete)
3. Try accessing URL in **incognito/private window**
4. Try a different browser

---

## Step 8: Verify with AWS CLI (Optional)

If you have AWS CLI installed:

```bash
# Check public access block settings
aws s3api get-public-access-block --bucket garagetunedautos-pictures --region eu-north-1

# Check bucket policy
aws s3api get-bucket-policy --bucket garagetunedautos-pictures --region eu-north-1

# Test object access
aws s3api head-object --bucket garagetunedautos-pictures --key sale-cars/test.jpg --region eu-north-1
```

---

## Common Mistakes

❌ **Mistake 1**: Bucket name typo in policy
- ✅ Fix: Double-check spelling: `garagetunedautos-pictures`

❌ **Mistake 2**: Missing `/*` in Resource
- ✅ Fix: Must be `arn:aws:s3:::bucket-name/*` (with `/*`)

❌ **Mistake 3**: Wrong region
- ✅ Fix: Make sure URL uses `eu-north-1`

❌ **Mistake 4**: One of the 4 "Block public access" boxes still checked
- ✅ Fix: Uncheck ALL 4 boxes

❌ **Mistake 5**: Policy not saved
- ✅ Fix: Click "Save changes" and verify it appears

---

## Still Not Working?

If you've done ALL the above and still get AccessDenied:

1. **Screenshot your bucket policy** and verify it matches exactly
2. **Screenshot your "Block public access" settings** (should all be unchecked)
3. **Check AWS CloudTrail** for permission errors
4. **Contact AWS Support** - there might be an account-level restriction

---

## Success Indicators

✅ You'll know it's working when:
- Image URLs open directly in browser
- Images display on your website
- No more `AccessDenied` errors
- Network tab shows `200 OK` status

---

## Quick Checklist

Before testing, verify:
- [ ] All 4 "Block public access" boxes are UNCHECKED
- [ ] Bucket policy is saved with correct bucket name
- [ ] Policy Resource ends with `/*`
- [ ] Object Ownership is set (either mode is fine)
- [ ] Waited 2-5 minutes after changes
- [ ] Testing in incognito/private browser window
- [ ] URL uses correct region (`eu-north-1`)

