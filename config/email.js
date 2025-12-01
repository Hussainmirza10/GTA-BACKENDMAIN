const nodemailer = require('nodemailer');
require('dotenv').config();

// Create transporter only if email is configured
let transporter = null;

if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  // Verify connection
  transporter.verify((error, success) => {
    if (error) {
      console.error('❌ Email configuration error:', error.message);
      console.error('💡 Make sure EMAIL_USER and EMAIL_PASS are set in .env');
      console.error('💡 For Gmail, use an App Password, not your regular password');
    } else {
      console.log('✅ Email server is ready to send messages');
    }
  });
} else {
  console.log('⚠️  Email service not configured. Set EMAIL_USER and EMAIL_PASS in .env to enable emails.');
}

// Email templates
const emailTemplates = {
  welcome: (name, verificationLink) => ({
    subject: 'Welcome to Garage Tuned Autos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Welcome to Garage Tuned Autos!</h1>
        <p>Hi ${name},</p>
        <p>Thank you for registering with us. Please verify your email address by clicking the link below:</p>
        <a href="${verificationLink}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">Verify Email</a>
        <p>Or copy and paste this link into your browser:</p>
        <p>${verificationLink}</p>
        <p>This link will expire in 24 hours.</p>
        <p>Best regards,<br>The GTA Team</p>
      </div>
    `,
  }),

  resetPassword: (name, resetLink) => ({
    subject: 'Reset Your Password - Garage Tuned Autos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Reset Your Password</h1>
        <p>Hi ${name},</p>
        <p>You requested to reset your password. Click the link below to reset it:</p>
        <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">Reset Password</a>
        <p>Or copy and paste this link into your browser:</p>
        <p>${resetLink}</p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>The GTA Team</p>
      </div>
    `,
  }),

  orderConfirmation: (order, items) => ({
    subject: `Order Confirmation #${order.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Order Confirmed!</h1>
        <p>Hi ${order.shippingAddress.firstName},</p>
        <p>Thank you for your order. Your order has been confirmed and is being processed.</p>
        <h2>Order Details:</h2>
        <p><strong>Order Number:</strong> ${order.orderNumber}</p>
        <p><strong>Order Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
        <p><strong>Total Amount:</strong> PKR ${order.total.toLocaleString()}</p>
        <h3>Items:</h3>
        <ul>
          ${items.map(item => `<li>${item.name} x${item.quantity} - PKR ${item.price.toLocaleString()}</li>`).join('')}
        </ul>
        <p>Best regards,<br>The GTA Team</p>
      </div>
    `,
  }),
};

// Send email function
const sendEmail = async (to, subject, html, text = '') => {
  try {
    // Check if transporter is configured
    if (!transporter) {
      console.warn('⚠️  Email service not configured. Email not sent.');
      return { success: false, error: 'Email service not configured' };
    }

    const mailOptions = {
      from: process.env.EMAIL_FROM || 'Garage Tuned Autos <noreply@gtautos.com>',
      to,
      subject,
      html,
      text,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email send error:', error.message);
    if (error.response) {
      console.error('Error details:', error.response);
    }
    return { success: false, error: error.message };
  }
};

module.exports = {
  transporter,
  sendEmail,
  emailTemplates,
};

