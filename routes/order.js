const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticate, isAdmin } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');
const Stripe = require('stripe');
const { sendEmail, emailTemplates } = require('../config/email');

const router = express.Router();

// Initialize Stripe
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// Helper function to generate order number
const generateOrderNumber = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `GTA-${timestamp}-${random}`;
};

// @route   POST /api/orders
// @desc    Create a new order
// @access  Private
router.post('/', authenticate, async (req, res, next) => {
  try {
    const {
      items,
      shippingAddress,
      billingAddress,
      shippingMethodId,
      couponCode,
      paymentMethod = 'stripe',
      paymentIntentId,
      postexOrderReference,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order items are required',
      });
    }

    if (!shippingAddress || !billingAddress) {
      return res.status(400).json({
        success: false,
        message: 'Shipping and billing addresses are required',
      });
    }

    // Validate and calculate order totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      // Validate required fields - price can be 0, but must be defined
      if (!item.product || item.quantity === undefined || item.quantity === null || item.price === undefined || item.price === null) {
        return res.status(400).json({
          success: false,
          message: `Invalid order item: product, quantity, and price are required. Received: ${JSON.stringify(item)}`,
        });
      }
      
      // Ensure quantity and price are numbers
      const quantity = Number(item.quantity);
      const price = Number(item.price);
      
      if (isNaN(quantity) || quantity < 1) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for item. Must be at least 1. Received: ${item.quantity}`,
        });
      }
      
      if (isNaN(price) || price < 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid price for item. Must be a number >= 0. Received: ${item.price}`,
        });
      }

      // Get product details
      const productResult = await query(
        'SELECT id, name, sku, stock_quantity, manage_stock, status FROM products WHERE id = $1',
        [item.product]
      );

      if (productResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: `Product ${item.product} not found`,
        });
      }

      const product = productResult.rows[0];

      if (product.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: `Product ${product.name} is not available`,
        });
      }

      // Check stock if managed - only check if stock_quantity is defined and valid
      if (product.manage_stock && product.stock_quantity !== null && product.stock_quantity !== undefined) {
        const stockQuantity = Number(product.stock_quantity) || 0;
        const requestedQuantity = Number(item.quantity) || 1;
        
        if (stockQuantity < requestedQuantity) {
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for ${product.name}. Available: ${stockQuantity}, Requested: ${requestedQuantity}`,
          });
        }
      }

      // Get variation if provided
      let variation = null;
      if (item.variation) {
        const variationResult = await query(
          'SELECT * FROM product_variations WHERE id = $1 AND product_id = $2 AND is_active = TRUE',
          [item.variation, item.product]
        );

        if (variationResult.rows.length > 0) {
          variation = variationResult.rows[0];

          // Check variation stock
          if (variation.stock_quantity < item.quantity) {
            return res.status(400).json({
              success: false,
              message: `Insufficient stock for selected variation`,
            });
          }
        }
      }

      const itemPrice = variation ? parseFloat(variation.price) : parseFloat(item.price);
      const itemTotal = itemPrice * item.quantity;
      subtotal += itemTotal;

      orderItems.push({
        product,
        variation,
        quantity: item.quantity,
        price: itemPrice,
        total: itemTotal,
        attributes: item.attributes || {},
      });
    }

    // Calculate shipping cost
    let shippingCost = 0;
    let shippingMethod = null;
    if (shippingMethodId) {
      const shippingResult = await query(
        'SELECT * FROM shipping_methods WHERE id = $1 AND is_active = TRUE',
        [shippingMethodId]
      );

      if (shippingResult.rows.length > 0) {
        shippingMethod = shippingResult.rows[0];
        shippingCost = parseFloat(shippingMethod.cost);

        // Check for free shipping threshold
        if (shippingMethod.free_threshold && subtotal >= parseFloat(shippingMethod.free_threshold)) {
          shippingCost = 0;
        }
      }
    }

    // Calculate tax
    const taxResult = await query(
      "SELECT * FROM tax_rates WHERE applies_to IN ('all', 'products') AND is_active = TRUE ORDER BY created_at DESC LIMIT 1"
    );
    let taxAmount = 0;
    if (taxResult.rows.length > 0) {
      const taxRate = taxResult.rows[0];
      if (taxRate.type === 'percentage') {
        taxAmount = (subtotal * parseFloat(taxRate.rate)) / 100;
      } else {
        taxAmount = parseFloat(taxRate.rate);
      }
    }

    // Apply coupon if provided
    let discountAmount = 0;
    let couponId = null;
    if (couponCode) {
      const couponResult = await query(
        'SELECT * FROM coupons WHERE code = $1 AND is_active = TRUE AND (valid_from IS NULL OR valid_from <= NOW()) AND (valid_until IS NULL OR valid_until >= NOW())',
        [couponCode.toUpperCase()]
      );

      if (couponResult.rows.length > 0) {
        const coupon = couponResult.rows[0];

        // Check usage limit
        if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
          return res.status(400).json({
            success: false,
            message: 'Coupon usage limit reached',
          });
        }

        // Check minimum amount
        if (coupon.minimum_amount && subtotal < parseFloat(coupon.minimum_amount)) {
          return res.status(400).json({
            success: false,
            message: `Minimum order amount of ${coupon.minimum_amount} required for this coupon`,
          });
        }

        couponId = coupon.id;

        // Calculate discount
        if (coupon.type === 'percentage') {
          discountAmount = (subtotal * parseFloat(coupon.value)) / 100;

          // Apply maximum discount if set
          if (coupon.maximum_discount && discountAmount > parseFloat(coupon.maximum_discount)) {
            discountAmount = parseFloat(coupon.maximum_discount);
          }
        } else {
          discountAmount = parseFloat(coupon.value);
          if (discountAmount > subtotal) {
            discountAmount = subtotal;
          }
        }
      } else {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired coupon code',
        });
      }
    }

    // Calculate total
    const total = subtotal + taxAmount + shippingCost - discountAmount;

    // Create order using transaction
    const orderData = await transaction(async (client) => {
      const orderNumber = generateOrderNumber();
      const orderId = uuidv4();

      // Determine payment status and payment reference
      let paymentStatus = 'pending';
      let paymentReference = null;
      
      if (paymentIntentId) {
        // Stripe payment
        paymentStatus = 'paid';
        paymentReference = paymentIntentId;
      } else if (postexOrderReference && paymentMethod === 'postex') {
        // PostEx COD - order is created but payment is pending (COD)
        paymentStatus = 'pending';
        paymentReference = postexOrderReference;
      } else if (paymentMethod === 'cash' || paymentMethod === 'postex') {
        // Cash or PostEx COD - payment pending
        paymentStatus = 'pending';
        paymentReference = postexOrderReference || null;
      }

      // Create order
      const orderResult = await client.query(
        `INSERT INTO orders (
          id, order_number, user_id, status, payment_status, payment_method, payment_intent_id,
          subtotal, tax_amount, shipping_cost, discount_amount, total,
          coupon_id, shipping_method_id, shipping_address, billing_address
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING *`,
        [
          orderId,
          orderNumber,
          req.user.id,
          'pending',
          paymentStatus,
          paymentMethod,
          paymentReference, // Store Stripe payment intent ID or PostEx order reference
          subtotal,
          taxAmount,
          shippingCost,
          discountAmount,
          total,
          couponId,
          // Validate UUID format for shippingMethodId - only use if valid UUID, otherwise null
          (shippingMethodId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(shippingMethodId)) ? shippingMethodId : null,
          JSON.stringify(shippingAddress),
          JSON.stringify(billingAddress),
        ]
      );

      // Create order items and update stock
      for (const item of orderItems) {
        await client.query(
          `INSERT INTO order_items (
            order_id, product_id, product_variation_id, product_name, product_sku,
            quantity, price, total, attributes
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            orderId,
            item.product.id,
            item.variation?.id || null,
            item.product.name,
            item.variation?.sku || item.product.sku,
            item.quantity,
            item.price,
            item.total,
            JSON.stringify(item.attributes),
          ]
        );

        // Update product stock
        if (item.product.manage_stock) {
          if (item.variation) {
            await client.query(
              'UPDATE product_variations SET stock_quantity = stock_quantity - $1 WHERE id = $2',
              [item.quantity, item.variation.id]
            );
          } else {
            await client.query(
              'UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2',
              [item.quantity, item.product.id]
            );
          }
        }
      }

      // Update coupon usage
      if (couponId) {
        await client.query(
          'UPDATE coupons SET used_count = used_count + 1 WHERE id = $1',
          [couponId]
        );
      }

      return orderResult.rows[0];
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: orderData,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/orders
// @desc    Get user's orders
// @access  Private
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT o.*, 
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', oi.id,
                   'product_id', oi.product_id,
                   'product_name', oi.product_name,
                   'product_sku', oi.product_sku,
                   'quantity', oi.quantity,
                   'price', oi.price,
                   'total', oi.total,
                   'attributes', oi.attributes
                 )
               ) FILTER (WHERE oi.id IS NOT NULL),
               '[]'::json
             ) as items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.user_id = $1
    `;
    const values = [req.user.id];
    let paramCount = 2;

    if (status) {
      queryText += ` AND o.status = $${paramCount++}`;
      values.push(status);
    }

    queryText += `
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT $${paramCount++} OFFSET $${paramCount++}
    `;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM orders WHERE user_id = $1';
    const countValues = [req.user.id];
    if (status) {
      countQuery += ' AND status = $2';
      countValues.push(status);
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/orders/all
// @desc    Get all orders (Admin)
// @access  Private (Admin)
router.get('/all', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, paymentStatus, userId } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT o.*, u.name as user_name, u.email as user_email,
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', oi.id,
                   'product_id', oi.product_id,
                   'product_name', oi.product_name,
                   'quantity', oi.quantity,
                   'price', oi.price,
                   'total', oi.total
                 )
               ) FILTER (WHERE oi.id IS NOT NULL),
               '[]'::json
             ) as items
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    if (status) {
      queryText += ` AND o.status = $${paramCount++}`;
      values.push(status);
    }

    if (paymentStatus) {
      queryText += ` AND o.payment_status = $${paramCount++}`;
      values.push(paymentStatus);
    }

    if (userId) {
      queryText += ` AND o.user_id = $${paramCount++}`;
      values.push(userId);
    }

    queryText += `
      GROUP BY o.id, u.id
      ORDER BY o.created_at DESC
      LIMIT $${paramCount++} OFFSET $${paramCount++}
    `;
    values.push(parseInt(limit), parseInt(offset));

    const result = await query(queryText, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM orders WHERE 1=1';
    const countValues = [];
    let countParam = 1;

    if (status) {
      countQuery += ` AND status = $${countParam++}`;
      countValues.push(status);
    }
    if (paymentStatus) {
      countQuery += ` AND payment_status = $${countParam++}`;
      countValues.push(paymentStatus);
    }
    if (userId) {
      countQuery += ` AND user_id = $${countParam++}`;
      countValues.push(userId);
    }

    const countResult = await query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /api/orders/:id
// @desc    Get order by ID
// @access  Private
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT o.*, u.name as user_name, u.email as user_email,
              COALESCE(
                json_agg(
                  json_build_object(
                    'id', oi.id,
                    'product_id', oi.product_id,
                    'product_variation_id', oi.product_variation_id,
                    'product_name', oi.product_name,
                    'product_sku', oi.product_sku,
                    'quantity', oi.quantity,
                    'price', oi.price,
                    'total', oi.total,
                    'attributes', oi.attributes
                  )
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'::json
              ) as items
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.id = $1
       GROUP BY o.id, u.id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    // Check if user owns this order or is admin
    if (result.rows[0].user_id !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/orders/:id/status
// @desc    Update order status (Admin)
// @access  Private (Admin)
router.put('/:id/status', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required',
      });
    }

    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid statuses: ${validStatuses.join(', ')}`,
      });
    }

    const result = await query(
      `UPDATE orders 
       SET status = $1, notes = COALESCE(notes, '') || $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, note ? `\n${new Date().toISOString()}: ${note}` : '', id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/orders/:id/tracking
// @desc    Add tracking information (Admin)
// @access  Private (Admin)
router.post('/:id/tracking', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { trackingNumber, carrier, estimatedDelivery, note } = req.body;

    if (!trackingNumber || !carrier) {
      return res.status(400).json({
        success: false,
        message: 'Tracking number and carrier are required',
      });
    }

    const result = await query(
      `UPDATE orders 
       SET tracking_number = $1, tracking_carrier = $2, 
           estimated_delivery = $3, status = 'shipped',
           notes = COALESCE(notes, '') || $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [
        trackingNumber,
        carrier,
        estimatedDelivery ? new Date(estimatedDelivery) : null,
        note ? `\nTracking: ${trackingNumber} (${carrier}) - ${note}` : `\nTracking: ${trackingNumber} (${carrier})`,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    res.json({
      success: true,
      message: 'Tracking information added successfully',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/orders/:id
// @desc    Delete order (Admin)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Soft delete - cancel order
    const result = await query(
      `UPDATE orders 
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    res.json({
      success: true,
      message: 'Order cancelled successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/orders/send-confirmation-email
// @desc    Send order confirmation email to customer
// @access  Private
router.post('/send-confirmation-email', authenticate, async (req, res, next) => {
  try {
    const { order, customer } = req.body;

    if (!order || !customer || !customer.email) {
      return res.status(400).json({
        success: false,
        message: 'Order and customer email are required',
      });
    }

    // Get order items if not provided
    let orderItems = order.items || [];
    if (!orderItems.length && order.id) {
      const itemsResult = await query(
        'SELECT * FROM order_items WHERE order_id = $1',
        [order.id]
      );
      orderItems = itemsResult.rows;
    }

    const emailContent = emailTemplates.orderConfirmation(order, orderItems);
    const emailResult = await sendEmail(
      customer.email,
      emailContent.subject,
      emailContent.html
    );

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send confirmation email',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Order confirmation email sent successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/orders/send-admin-notification
// @desc    Send admin notification email for new order
// @access  Private
router.post('/send-admin-notification', authenticate, async (req, res, next) => {
  try {
    const { order, customer } = req.body;

    if (!order) {
      return res.status(400).json({
        success: false,
        message: 'Order is required',
      });
    }

    // Get admin email from environment or use default
    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
    
    if (!adminEmail) {
      // If no admin email configured, just return success (don't block order)
      return res.json({
        success: true,
        message: 'Admin email not configured, skipping notification',
      });
    }

    // Get order items
    let orderItems = order.items || [];
    if (!orderItems.length && order.id) {
      const itemsResult = await query(
        'SELECT * FROM order_items WHERE order_id = $1',
        [order.id]
      );
      orderItems = itemsResult.rows;
    }

    const subject = `New Order #${order.orderNumber || order.order_number || order.id}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">New Order Received</h1>
        <p>A new order has been placed:</p>
        <h2>Order Details:</h2>
        <p><strong>Order Number:</strong> ${order.orderNumber || order.order_number || order.id}</p>
        <p><strong>Customer:</strong> ${customer?.name || 'N/A'}</p>
        <p><strong>Customer Email:</strong> ${customer?.email || order.shippingAddress?.email || 'N/A'}</p>
        <p><strong>Total Amount:</strong> PKR ${(order.total || 0).toLocaleString()}</p>
        <h3>Items:</h3>
        <ul>
          ${orderItems.map(item => `<li>${item.name || item.product_name} x${item.quantity} - PKR ${(item.price || 0).toLocaleString()}</li>`).join('')}
        </ul>
        <p>Please process this order.</p>
      </div>
    `;

    const emailResult = await sendEmail(adminEmail, subject, html);

    if (!emailResult.success) {
      // Don't fail the request if admin email fails
      return res.json({
        success: false,
        message: 'Admin notification email failed to send',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Admin notification email sent successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/orders/send-status-update-email
// @desc    Send order status update email to customer
// @access  Private
router.post('/send-status-update-email', authenticate, async (req, res, next) => {
  try {
    const { order, newStatus, note } = req.body;

    if (!order || !newStatus) {
      return res.status(400).json({
        success: false,
        message: 'Order and newStatus are required',
      });
    }

    const customerEmail = order.shippingAddress?.email || order.billingAddress?.email;
    if (!customerEmail) {
      return res.status(400).json({
        success: false,
        message: 'Customer email not found in order',
      });
    }

    const subject = `Order Status Update #${order.orderNumber || order.order_number || order.id}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Order Status Updated</h1>
        <p>Hi ${order.shippingAddress?.firstName || 'Customer'},</p>
        <p>Your order status has been updated.</p>
        <h2>Order Details:</h2>
        <p><strong>Order Number:</strong> ${order.orderNumber || order.order_number || order.id}</p>
        <p><strong>New Status:</strong> ${newStatus}</p>
        ${note ? `<p><strong>Note:</strong> ${note}</p>` : ''}
        <p>Best regards,<br>The GTA Team</p>
      </div>
    `;

    const emailResult = await sendEmail(customerEmail, subject, html);

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send status update email',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Status update email sent successfully',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/orders/:id/resend-confirmation
// @desc    Resend order confirmation email
// @access  Private
router.post('/:id/resend-confirmation', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { order, customer } = req.body;

    // Get order if not provided
    let orderData = order;
    if (!orderData) {
      const orderResult = await query(
        'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
        [id, req.user.id]
      );

      if (orderResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Order not found',
        });
      }

      orderData = orderResult.rows[0];
    }

    // Get customer if not provided
    let customerData = customer;
    if (!customerData) {
      const shippingAddress = typeof orderData.shipping_address === 'string' 
        ? JSON.parse(orderData.shipping_address) 
        : orderData.shipping_address;
      
      customerData = {
        name: shippingAddress?.firstName ? `${shippingAddress.firstName} ${shippingAddress.lastName || ''}`.trim() : 'Customer',
        email: shippingAddress?.email,
      };
    }

    if (!customerData.email) {
      return res.status(400).json({
        success: false,
        message: 'Customer email is required',
      });
    }

    // Get order items
    const itemsResult = await query(
      'SELECT * FROM order_items WHERE order_id = $1',
      [id]
    );
    const orderItems = itemsResult.rows;

    const emailContent = emailTemplates.orderConfirmation(orderData, orderItems);
    const emailResult = await sendEmail(
      customerData.email,
      emailContent.subject,
      emailContent.html
    );

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to resend confirmation email',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Order confirmation email resent successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

