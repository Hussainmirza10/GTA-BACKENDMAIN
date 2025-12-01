# Email Configuration Guide

## Why You're Not Receiving Emails

If you're seeing "User registered successfully. Please check your email to verify your account" but not receiving emails, it's because the email service is not configured.

## Quick Fix for Development

For now, the verification link is logged in the console. Check your backend terminal output when you register a user. You'll see:
```
📧 Verification link (for development): http://localhost:3033/verify/[userId]/[token]
```

## Option 1: Configure Gmail SMTP (Recommended)

### Step 1: Enable 2-Factor Authentication on Gmail

1. Go to your Google Account settings
2. Enable 2-Factor Authentication if not already enabled

### Step 2: Generate App Password

1. Go to: https://myaccount.google.com/apppasswords
2. Select "Mail" and "Other (Custom name)"
3. Name it "GTA Backend"
4. Click "Generate"
5. Copy the 16-character password (no spaces)

### Step 3: Update .env File

Add these to your `backend/.env` file:

```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_16_character_app_password
EMAIL_FROM=Garage Tuned Autos <your_gmail@gmail.com>
```

**Important:** Use the App Password, NOT your regular Gmail password!

### Step 4: Restart Backend

```bash
# Stop the server (Ctrl+C)
# Then restart
npm run dev
```

You should now see:
```
✅ Email server is ready to send messages
```

## Option 2: Use Other Email Services

### Outlook/Hotmail
```env
EMAIL_HOST=smtp-mail.outlook.com
EMAIL_PORT=587
EMAIL_USER=your_email@outlook.com
EMAIL_PASS=your_password
```

### Yahoo Mail
```env
EMAIL_HOST=smtp.mail.yahoo.com
EMAIL_PORT=587
EMAIL_USER=your_email@yahoo.com
EMAIL_PASS=your_app_password
```

### Custom SMTP
```env
EMAIL_HOST=your_smtp_server.com
EMAIL_PORT=587
EMAIL_USER=your_email@domain.com
EMAIL_PASS=your_password
```

## Option 3: Development Mode (Skip Email)

If you don't want to configure email for development, you can:

1. Leave `EMAIL_USER` and `EMAIL_PASS` empty in `.env`
2. Check the backend console logs for the verification link
3. Or manually verify users in the database

## Testing Email

After configuring email, test it:

```bash
curl -X POST http://localhost:5000/api/user/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","name":"Test User"}'
```

Check your email inbox and spam folder.

## Troubleshooting

### "Invalid login" error
- Make sure you're using an App Password, not your regular password
- For Gmail, 2FA must be enabled

### "Connection timeout" error
- Check your firewall settings
- Verify EMAIL_HOST and EMAIL_PORT are correct
- Try using port 465 with `secure: true`

### Emails going to spam
- Check your spam/junk folder
- Verify EMAIL_FROM address matches EMAIL_USER
- Add SPF/DKIM records to your domain (for production)

### Still not working?
- Check backend console logs for detailed error messages
- Verify all environment variables are set correctly
- Make sure you restarted the server after updating .env

## Verification Link Format

The verification link will be:
```
http://localhost:3033/verify/[userId]/[token]
```

Example:
```
http://localhost:3033/verify/123e4567-e89b-12d3-a456-426614174000/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Manual Verification (Development)

If email is not configured, you can manually verify users:

1. Get the verification token from console logs or database
2. Visit: `http://localhost:5000/api/user/verify/[userId]/[token]`
3. Or update database directly:
```sql
UPDATE users SET is_verified = TRUE WHERE email = 'user@example.com';
```

