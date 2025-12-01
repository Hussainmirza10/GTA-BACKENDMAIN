# Remaining Routes to Implement

The following route files need to be created. They follow the same pattern as the existing routes:

## 1. Shipping Routes (`routes/shipping.js`)
- `GET /api/shipping` - Get all shipping methods
- `GET /api/shipping/:id` - Get shipping method by ID
- `GET /api/shipping/available` - Get available shipping methods
- `POST /api/shipping/calculate` - Calculate shipping cost
- `POST /api/shipping` - Create shipping method (Admin)
- `PUT /api/shipping/:id` - Update shipping method (Admin)
- `DELETE /api/shipping/:id` - Delete shipping method (Admin)

## 2. Tax Routes (`routes/tax.js`)
- `GET /api/tax` - Get all tax rates
- `GET /api/tax/:id` - Get tax rate by ID
- `POST /api/tax/calculate` - Calculate tax
- `POST /api/tax` - Create tax rate (Admin)
- `PUT /api/tax/:id` - Update tax rate (Admin)
- `DELETE /api/tax/:id` - Delete tax rate (Admin)

## 3. Coupon Routes (`routes/coupon.js`)
- `GET /api/coupons` - Get all coupons
- `GET /api/coupons/:id` - Get coupon by ID
- `POST /api/coupons/validate` - Validate coupon code
- `POST /api/coupons` - Create coupon (Admin)
- `PUT /api/coupons/:id` - Update coupon (Admin)
- `DELETE /api/coupons/:id` - Delete coupon (Admin)

## 4. Address Book Routes (`routes/addressBook.js`)
- `GET /api/address-book` - Get user's addresses
- `GET /api/address-book/primary` - Get primary address
- `GET /api/address-book/:id` - Get address by ID
- `POST /api/address-book` - Create address (Private)
- `PUT /api/address-book/:id` - Update address (Private)
- `DELETE /api/address-book/:id` - Delete address (Private)
- `PUT /api/address-book/:id/primary` - Set as primary address (Private)

## 5. Blog Routes (`routes/blog.js`)
- `GET /api/blogs/getAll` - Get all blogs
- `GET /api/blogs/get/:id` - Get blog by ID
- `POST /api/blogs/add` - Create blog (Admin)
- `PUT /api/blogs/update` - Update blog (Admin)
- `DELETE /api/blogs/delete` - Delete blog (Admin)
- `POST /api/blogs/upload-image` - Upload blog image (Admin)

## 6. Blog Comment Routes (`routes/blogComment.js`)
- `GET /api/blog-comments` - Get all comments
- `GET /api/blog-comments/blog/:blogId` - Get comments by blog
- `GET /api/blog-comments/:id` - Get comment by ID
- `POST /api/blog-comments` - Create comment (Private)
- `PUT /api/blog-comments/:id` - Update comment (Private)
- `DELETE /api/blog-comments/:id` - Delete comment (Private/Admin)
- `GET /api/blog-comments/admin/all` - Get all comments (Admin)
- `GET /api/blog-comments/admin/stats` - Get comment stats (Admin)
- `PUT /api/blog-comments/admin/:id/moderate` - Moderate comment (Admin)
- `POST /api/blog-comments/admin/bulk-moderate` - Bulk moderate (Admin)

## 7. Forum Routes (`routes/forum.js`)
### Categories:
- `GET /api/forum/categories` - Get all categories
- `POST /api/forum/categories` - Create category (Admin)
- `PUT /api/forum/categories/:id` - Update category (Admin)
- `DELETE /api/forum/categories/:id` - Delete category (Admin)

### Topics:
- `GET /api/forum/topics` - Get all topics
- `GET /api/forum/topics/:id` - Get topic by ID
- `POST /api/forum/topics` - Create topic (Private)
- `PUT /api/forum/topics/:id` - Update topic (Private/Admin)
- `DELETE /api/forum/topics/:id` - Delete topic (Private/Admin)
- `POST /api/forum/topics/:id/like` - Toggle like (Private)
- `PUT /api/forum/topics/:id/pin` - Pin/unpin topic (Admin)
- `PUT /api/forum/topics/:id/lock` - Lock/unlock topic (Admin)

### Comments:
- `GET /api/forum/topics/:topicId/comments` - Get comments by topic
- `POST /api/forum/topics/:topicId/comments` - Create comment (Private)
- `PUT /api/forum/comments/:id` - Update comment (Private/Admin)
- `DELETE /api/forum/comments/:id` - Delete comment (Private/Admin)
- `POST /api/forum/comments/:id/like` - Toggle like (Private)

### Replies:
- `GET /api/forum/comments/:commentId/replies` - Get replies by comment
- `POST /api/forum/comments/:commentId/replies` - Create reply (Private)
- `PUT /api/forum/replies/:id` - Update reply (Private/Admin)
- `DELETE /api/forum/replies/:id` - Delete reply (Private/Admin)
- `POST /api/forum/replies/:id/like` - Toggle like (Private)

### Search & Stats:
- `GET /api/forum/search` - Search forum
- `GET /api/forum/stats` - Get forum stats
- `POST /api/forum/upload-image` - Upload forum image (Private)

## 8. Video Routes (`routes/video.js`)
- `GET /api/video/getAll` - Get all videos
- `GET /api/video/getById` - Get video by ID
- `GET /api/video/getByCategory` - Get videos by category
- `GET /api/video/getByOwner` - Get videos by owner
- `POST /api/video/add` - Create video (Admin)
- `PUT /api/video/update` - Update video (Admin)
- `DELETE /api/video/delete` - Delete video (Admin)

## 9. Ads Routes (`routes/ad.js`)
- `GET /api/ads/getAll` - Get all ads
- `POST /api/ads/add` - Create ad (Admin)
- `PUT /api/ads/update` - Update ad (Admin)
- `DELETE /api/ads/delete` - Delete ad (Admin)

## Implementation Notes

1. **Follow existing patterns**: Use the same structure as `routes/car.js`, `routes/product.js`, etc.
2. **Use middleware**: Apply `authenticate`, `isAdmin`, `optionalAuth` as needed
3. **Error handling**: All routes use the error handler middleware
4. **Database queries**: Use the `query` helper from `config/database.js`
5. **Validation**: Add validation using `express-validator` where needed
6. **File uploads**: Use multer middleware for image uploads
7. **Pagination**: Implement pagination for list endpoints
8. **Filtering**: Add filtering/searching where applicable

## Testing

After implementing each route, test with:
- Postman
- curl commands
- Your frontend application

## Reference

See existing routes for examples:
- `routes/auth.js` - Authentication
- `routes/user.js` - User management
- `routes/car.js` - Car CRUD operations
- `routes/product.js` - Product CRUD with variations
- `routes/order.js` - Order management
- `routes/category.js` - Category management

