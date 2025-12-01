# 🔧 How to Add S3 Bucket Policy - Step by Step

## The Problem
You're getting `AccessDenied` because there's **no bucket policy** to allow public read access.

## Solution: Add Bucket Policy

### Step 1: Go to Your Bucket Permissions

1. Open: https://s3.console.aws.amazon.com/s3/buckets/garagetunedautos-pictures?region=eu-north-1&tab=permissions
2. Make sure you're on the **Permissions** tab

### Step 2: Find Bucket Policy Section

1. Scroll down to **Bucket policy**
2. You should see: "Bucket policy (0 statements)"
3. Click **Edit** button

### Step 3: Paste This Policy

Copy and paste this **EXACT** JSON into the policy editor:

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

### Step 4: Verify Before Saving

**IMPORTANT**: Check these things:
- ✅ Bucket name is exactly: `garagetunedautos-pictures` (no typos)
- ✅ The `/*` at the end of the Resource line is present
- ✅ No extra spaces or characters
- ✅ JSON is valid (no trailing commas)

### Step 5: Save the Policy

1. Click **Save changes** button
2. If AWS shows a warning about public access, click **Save anyway** or **Confirm**
3. You should see: "Bucket policy (1 statement)" after saving

### Step 6: Verify Block Public Access is OFF

**BEFORE testing**, make sure:
1. Scroll up to **Block public access (bucket settings)**
2. Click **Edit**
3. **ALL 4 BOXES MUST BE UNCHECKED**:
   - ☐ Block all public access
   - ☐ Block public access to buckets and objects granted through new access control lists (ACLs)
   - ☐ Block public access to buckets and objects granted through any access control lists (ACLs)
   - ☐ Block public access to buckets and objects granted through new public bucket or access point policies
   - ☐ Block public and cross-account access to buckets and objects through any public bucket or access point policies
4. If any are checked, **UNCHECK THEM ALL**
5. Click **Save changes**

### Step 7: Test

1. Wait 1-2 minutes for changes to propagate
2. Try opening an image URL in a new browser tab:
   ```
   https://garagetunedautos-pictures.s3.eu-north-1.amazonaws.com/sale-cars/download-(1)-1764092868819-31904063-0.jpg
   ```
3. You should see the image, NOT an XML error

## Visual Guide

After adding the policy, your **Bucket policy** section should look like this:

```
Bucket policy (1 statement)
┌─────────────────────────────────────────────────────────┐
│ {                                                        │
│   "Version": "2012-10-17",                              │
│   "Statement": [                                        │
│     {                                                    │
│       "Sid": "PublicReadGetObject",                     │
│       "Effect": "Allow",                                │
│       "Principal": "*",                                 │
│       "Action": "s3:GetObject",                         │
│       "Resource": "arn:aws:s3:::garagetunedautos-      │
│                    pictures/*"                          │
│     }                                                    │
│   ]                                                      │
│ }                                                        │
└─────────────────────────────────────────────────────────┘
```

## Common Errors

### Error: "Policy has invalid resource"
- **Fix**: Make sure bucket name is exactly `garagetunedautos-pictures`
- **Fix**: Make sure Resource ends with `/*`

### Error: "Invalid JSON"
- **Fix**: Check for trailing commas
- **Fix**: Make sure all quotes are correct
- **Fix**: Use a JSON validator if needed

### Error: "Public access blocked"
- **Fix**: Uncheck ALL 4 "Block public access" boxes first
- **Fix**: Then add the bucket policy

## After Adding Policy

✅ Images should load in browser
✅ Images should display on your website
✅ No more `AccessDenied` errors

## Still Not Working?

If you've added the policy and still get AccessDenied:

1. **Double-check bucket name** in the policy matches exactly
2. **Verify all 4 "Block public access" boxes are unchecked**
3. **Wait 2-5 minutes** for changes to propagate
4. **Clear browser cache** and try again
5. **Test in incognito/private window**

