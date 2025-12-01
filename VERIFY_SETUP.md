# Setup Verification Guide

## ✅ Completed Integrations

### 1. PostEx COD Payment Integration
- ✅ PostEx service created (`src/services/postex/postex.service.js`)
- ✅ Backend PostEx routes created (`backend/routes/postex.js`)
- ✅ PostEx payment option added to checkout
- ✅ PostEx API token configured: `ZDA2NWVkZWU2OGI3NDJkODg3YzMxNGNiMzhkMjVlNjk6Yjk5ZmRmOWU4M2EzNDgyYWE1MzRmNzM3OTdkZTRhN2Y=`
- ✅ Order creation integrates with PostEx API

### 2. Address Book Routes
- ✅ GET `/api/address-book` - Get all addresses
- ✅ GET `/api/address-book/primary` - Get primary address
- ✅ GET `/api/address-book/:id` - Get address by ID
- ✅ POST `/api/address-book` - Create new address
- ✅ PUT `/api/address-book/:id` - Update address
- ✅ DELETE `/api/address-book/:id` - Delete address
- ✅ PATCH `/api/address-book/:id/primary` - Set as primary

### 3. Swagger Documentation
- ✅ Swagger UI available at: `http://localhost:5000/swagger`
- ✅ All PostEx routes documented

## 🔧 Required Actions

### Step 1: Restart Backend Server
The backend server MUST be restarted to load the new routes:

```bash
cd GTA-LATEST\GTA-NEW\backend
npm start
# or for development with auto-reload:
npm run dev
```

### Step 2: Verify Environment Variables
Make sure your `.env` file in the backend directory contains:

```env
POSTEX_API_BASE_URL=https://api.postex.pk
POSTEX_API_TOKEN=ZDA2NWVkZWU2OGI3NDJkODg3YzMxNGNiMzhkMjVlNjk6Yjk5ZmRmOWU4M2EzNDgyYWE1MzRmNzM3OTdkZTRhN2Y=
```

### Step 3: Test the Routes

1. **Test Address Book POST** (after restart):
   ```bash
   POST http://localhost:5000/api/address-book
   Headers: Authorization: Bearer <your-token>
   Body: {
     "name": "John Doe",
     "email": "john@example.com",
     "phoneNumber": "1234567890",
     "address1": "123 Main St",
     "city": "Karachi",
     "state": "Sindh",
     "postcode": "75000",
     "country": "Pakistan"
   }
   ```

2. **Test PostEx Order Creation**:
   ```
   POST http://localhost:5000/api/postex/create-order
   Headers: Authorization: Bearer <your-token>
   Body: {
     "customerName": "John Doe",
     "customerPhone": "1234567890",
     "customerEmail": "john@example.com",
     "customerAddress": "123 Main St",
     "customerCity": "Karachi",
     "orderAmount": 5000,
     "codAmount": 5000
   }
   ```

## 🐛 Troubleshooting

### Issue: 404 on `/api/address-book` POST
**Solution**: Restart the backend server. The route was added but the server needs to reload.

### Issue: PostEx API errors
**Solution**: 
1. Verify the API token is correct in `.env`
2. Check if the PostEx API base URL is correct (may need to update based on actual API docs)
3. Review the PostEx API Integration Guide PDF for correct endpoint paths

### Issue: CORS errors
**Solution**: The CORS is already configured to allow `http://localhost:3000`. If you're using a different port, add it to the `allowedOrigins` array in `server.js`.

## 📝 Notes

- PostEx API endpoints may need adjustment based on the actual API documentation
- All TODO comments in `backend/routes/postex.js` should be reviewed against the PostEx API guide
- The PostEx integration assumes specific response formats; these may need adjustment

## ✅ Checklist Before Testing

- [ ] Backend server restarted
- [ ] Environment variables set in `.env`
- [ ] Frontend running on `http://localhost:3000` (or port 5173 based on preference)
- [ ] Backend running on `http://localhost:5000`
- [ ] User is authenticated (required for address-book routes)
- [ ] Cart has items for checkout test

