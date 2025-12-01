# Quick Email Configuration Fix

## Option 1: Skip Email for Development (Easiest - No Email Needed)

If you don't want to configure email right now, the code will already work! It just logs the verification link to the console.

**What happens:**
- User registration will work
- Verification link will be shown in your backend console logs
- No email will be sent
- You can manually verify users or use the link from console

**No action needed** - The code already handles this!

---

## Option 2: Configure Gmail to Send Real Emails

If you want to send actual emails, you need to add these 3 things to your `backend/.env` file:

### What You Need:

1. **Your Gmail address**
   - Example: `youremail@gmail.com`

2. **Gmail App Password** (NOT your regular password!)
   - You need to generate this from Google
   - See instructions below

3. **Optional: Your name for "From" field**
   - Example: `Garage Tuned Autos <youremail@gmail.com>`

### How to Get Gmail App Password:

**Step 1:** Go to: https://myaccount.google.com/apppasswords

**Step 2:** 
- Select "Mail" 
- Select "Other (Custom name)"
- Type: "GTA Backend"
- Click "Generate"

**Step 3:**
- Copy the 16-character password (looks like: `abcd efgh ijkl mnop`)
- Remove spaces when using it

### Add to Your .env File:

Open `backend/.env` and add these lines:

```env
EMAIL_USER=youremail@gmail.com
EMAIL_PASS=abcdefghijklmnop
EMAIL_FROM=Garage Tuned Autos <youremail@gmail.com>
```

Replace:
- `youremail@gmail.com` with your actual Gmail
- `abcdefghijklmnop` with your 16-character App Password (no spaces)
- Keep `EMAIL_FROM` the same or customize it

### Restart Backend:

After updating `.env`, restart your backend:

```bash
# Stop server (Ctrl+C)
# Then restart
npm run dev
```

You should see:
```
✅ Email server is ready to send messages
```

---

## What I Need From You (If You Want Option 2):

Just tell me:
1. "I want to use Gmail - here's my email: yourname@gmail.com"
2. Then follow the App Password steps above and give me the password
3. OR just tell me "skip email for now" and I'll make sure it works without emails

---

## Current Status:

✅ **Right now, your backend will work without email configuration!**
- It will log verification links to console
- Registration will succeed
- You can verify users manually

The only thing you need is to check your backend console logs for the verification link when a user registers.

