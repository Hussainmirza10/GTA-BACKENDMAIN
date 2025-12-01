const express = require('express');
const axios = require('axios');
const router = express.Router();

// PostEx API Configuration
// TODO: Update base URL based on actual PostEx API documentation
const POSTEX_API_BASE_URL = process.env.POSTEX_API_BASE_URL || 'https://api.postex.pk'; // Update this URL
const POSTEX_API_TOKEN = process.env.POSTEX_API_TOKEN || 'ZDA2NWVkZWU2OGI3NDJkODg3YzMxNGNiMzhkMjVlNjk6Yjk5ZmRmOWU4M2EzNDgyYWE1MzRmNzM3OTdkZTRhN2Y=';

// Helper function to make PostEx API requests
const postexRequest = async (method, endpoint, data = null) => {
  try {
    const config = {
      method,
      url: `${POSTEX_API_BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${POSTEX_API_TOKEN}`,
        // Alternative: Some APIs use different auth formats
        // 'Authorization': `Basic ${POSTEX_API_TOKEN}`,
        // 'X-API-Key': POSTEX_API_TOKEN,
        'Content-Type': 'application/json',
      },
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error('PostEx API Error:', error.response?.data || error.message);
    throw {
      message: error.response?.data?.message || error.message || 'PostEx API request failed',
      status: error.response?.status || 500,
      data: error.response?.data,
    };
  }
};

/**
 * @swagger
 * /api/postex/create-order:
 *   post:
 *     summary: Create a COD order via PostEx API
 *     tags: [PostEx]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - customerName
 *               - customerPhone
 *               - customerAddress
 *               - customerCity
 *               - orderAmount
 *             properties:
 *               customerName:
 *                 type: string
 *               customerPhone:
 *                 type: string
 *               customerEmail:
 *                 type: string
 *               customerAddress:
 *                 type: string
 *               customerCity:
 *                 type: string
 *               customerArea:
 *                 type: string
 *               orderAmount:
 *                 type: number
 *               codAmount:
 *                 type: number
 *               orderDescription:
 *                 type: string
 *               orderItems:
 *                 type: array
 *     responses:
 *       200:
 *         description: PostEx COD order created successfully
 *       400:
 *         description: Missing required fields
 *       500:
 *         description: Failed to create PostEx COD order
 */
router.post('/create-order', async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      customerCity,
      customerArea,
      orderAmount,
      orderDescription,
      orderItems,
      // Additional fields that might be needed based on API docs
      pickupAddressId,
      codAmount,
    } = req.body;

    // Validate required fields
    if (!customerName || !customerPhone || !customerAddress || !customerCity || !orderAmount) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: customerName, customerPhone, customerAddress, customerCity, and orderAmount are required',
      });
    }

    // Prepare PostEx order data
    // TODO: Adjust this structure based on actual PostEx API documentation
    const postexOrderData = {
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || '',
      customer_address: customerAddress,
      customer_city: customerCity,
      customer_area: customerArea || '',
      order_amount: parseFloat(orderAmount),
      cod_amount: codAmount || parseFloat(orderAmount),
      order_description: orderDescription || 'Online Order',
      order_items: orderItems || [],
      // Additional fields based on API requirements
      ...(pickupAddressId && { pickup_address_id: pickupAddressId }),
    };

    // Create order via PostEx API
    // TODO: Update endpoint path based on actual API documentation
    const result = await postexRequest('POST', '/api/v1/orders', postexOrderData);

    res.json({
      success: true,
      message: 'PostEx COD order created successfully',
      data: result,
    });
  } catch (error) {
    console.error('PostEx create order error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to create PostEx COD order',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
});

/**
 * @swagger
 * /api/postex/operational-cities:
 *   get:
 *     summary: Get list of cities where COD is available
 *     tags: [PostEx]
 *     responses:
 *       200:
 *         description: List of operational cities
 *       500:
 *         description: Failed to fetch operational cities
 */
router.get('/operational-cities', async (req, res, next) => {
  try {
    // TODO: Update endpoint path based on actual API documentation
    const result = await postexRequest('GET', '/api/v1/cities');

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('PostEx operational cities error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch operational cities',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
});

/**
 * @swagger
 * /api/postex/pickup-addresses:
 *   get:
 *     summary: Get available pickup addresses
 *     tags: [PostEx]
 *     responses:
 *       200:
 *         description: List of pickup addresses
 *       500:
 *         description: Failed to fetch pickup addresses
 */
router.get('/pickup-addresses', async (req, res, next) => {
  try {
    // TODO: Update endpoint path based on actual API documentation
    const result = await postexRequest('GET', '/api/v1/pickup-addresses');

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('PostEx pickup addresses error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch pickup addresses',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
});

/**
 * @swagger
 * /api/postex/track/{trackingNumber}:
 *   get:
 *     summary: Track a PostEx order
 *     tags: [PostEx]
 *     parameters:
 *       - in: path
 *         name: trackingNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: PostEx order tracking number
 *     responses:
 *       200:
 *         description: Order tracking information
 *       400:
 *         description: Tracking number is required
 *       500:
 *         description: Failed to track order
 */
router.get('/track/:trackingNumber', async (req, res, next) => {
  try {
    const { trackingNumber } = req.params;

    if (!trackingNumber) {
      return res.status(400).json({
        success: false,
        message: 'Tracking number is required',
      });
    }

    // TODO: Update endpoint path based on actual API documentation
    const result = await postexRequest('GET', `/api/v1/orders/${trackingNumber}/track`);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('PostEx track order error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to track order',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
});

/**
 * @swagger
 * /api/postex/cancel-order:
 *   post:
 *     summary: Cancel a PostEx order
 *     tags: [PostEx]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - orderId
 *             properties:
 *               orderId:
 *                 type: string
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Order cancelled successfully
 *       400:
 *         description: Order ID is required
 *       500:
 *         description: Failed to cancel order
 */
router.post('/cancel-order', async (req, res, next) => {
  try {
    const { orderId, reason } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: 'Order ID is required',
      });
    }

    // TODO: Update endpoint path and request body based on actual API documentation
    const result = await postexRequest('POST', `/api/v1/orders/${orderId}/cancel`, {
      reason: reason || 'Customer requested cancellation',
    });

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      data: result,
    });
  } catch (error) {
    console.error('PostEx cancel order error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to cancel order',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
});

module.exports = router;
