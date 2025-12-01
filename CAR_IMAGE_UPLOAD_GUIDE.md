# Car Image Upload to S3 - Complete Guide

## ✅ What's Been Implemented:

### 1. **S3 Upload Integration**
- ✅ Car images are uploaded to S3 when `USE_S3=true` in `.env`
- ✅ Images are organized by folder based on car category:
  - **Sale cars** → `sale-cars/` folder
  - **Rent cars** → `rent-cars/` folder

### 2. **Upload Endpoint**
- **Route**: `POST /api/car/uploadCarImages`
- **Authentication**: Required (Private)
- **Parameters**:
  - `files`: Image files (multipart/form-data)
  - `category`: Query parameter or body field - `'sale'` or `'rent'` (optional, defaults to `'sale'`)

### 3. **How It Works**

#### When Creating a New Car:

1. **Upload Images First**:
   ```
   POST /api/car/uploadCarImages?category=sale
   ```
   or
   ```
   POST /api/car/uploadCarImages
   Body: { category: 'sale' }
   Files: [image1.jpg, image2.jpg, ...]
   ```

2. **Response**:
   ```json
   {
     "success": true,
     "message": "Images uploaded successfully",
     "urls": [
       "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image1-1234567890.jpg",
       "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image2-1234567891.jpg"
     ],
     "images": [...],
     "category": "sale",
     "storage": "s3"
   }
   ```

3. **Create Car with Image URLs**:
   ```
   POST /api/car/add
   Body: {
     make: "Toyota",
     model: "Camry",
     category: "sale",
     images: [
       "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image1-1234567890.jpg",
       "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image2-1234567891.jpg"
     ],
     ...
   }
   ```

### 4. **Folder Organization**

Images are automatically organized based on category:

- **Sale Cars** (`category: 'sale'`):
  - Folder: `sale-cars/`
  - Example: `https://bucket.s3.eu-north-1.amazonaws.com/sale-cars/car-image-123.jpg`

- **Rent Cars** (`category: 'rent'`):
  - Folder: `rent-cars/`
  - Example: `https://bucket.s3.eu-north-1.amazonaws.com/rent-cars/car-image-456.jpg`

### 5. **Image URLs in Database**

When you fetch cars (`GET /api/car/getAll` or `POST /api/car/getById`), the `images` field contains S3 URLs:

```json
{
  "id": 123,
  "make": "Toyota",
  "model": "Camry",
  "category": "sale",
  "images": [
    "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image1-1234567890.jpg",
    "https://gta-autos-uploads.s3.eu-north-1.amazonaws.com/sale-cars/image2-1234567891.jpg"
  ]
}
```

### 6. **Frontend Integration**

#### Upload Images:
```javascript
const formData = new FormData();
formData.append('files', file1);
formData.append('files', file2);
// Add category as query parameter or in body
const category = 'sale'; // or 'rent'

const response = await fetch(`/api/car/uploadCarImages?category=${category}`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});

const { urls } = await response.json();
// Use these URLs when creating the car
```

#### Create Car:
```javascript
const carData = {
  make: 'Toyota',
  model: 'Camry',
  category: 'sale',
  images: urls, // S3 URLs from upload
  price: 25000,
  // ... other fields
};

await fetch('/api/car/add', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify(carData)
});
```

### 7. **Important Notes**

- ✅ **S3 URLs are automatically returned** when fetching cars
- ✅ **Category determines folder** (`sale-cars/` or `rent-cars/`)
- ✅ **Images are stored as full S3 URLs** in the database
- ✅ **No changes needed** to car retrieval endpoints - they already return image URLs correctly

### 8. **Testing**

1. **Test Upload**:
   ```bash
   curl -X POST http://localhost:5000/api/car/uploadCarImages?category=sale \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -F "files=@image1.jpg" \
     -F "files=@image2.jpg"
   ```

2. **Verify S3**:
   - Check your S3 bucket: `gta-autos-uploads`
   - Look in `sale-cars/` or `rent-cars/` folders
   - Images should be publicly accessible

3. **Test Car Creation**:
   - Use the returned S3 URLs when creating a car
   - Verify the car is created with correct image URLs

### 9. **Troubleshooting**

**Images not uploading to S3?**
- Check `USE_S3=true` in `.env`
- Verify AWS credentials are correct
- Check bucket name matches
- Ensure bucket region is `eu-north-1`

**Wrong folder?**
- Make sure `category` parameter is `'sale'` or `'rent'`
- Check query parameter or body field is being sent

**Images not showing?**
- Verify S3 bucket has public read access
- Check bucket policy allows public read
- Verify CORS is configured correctly

