const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const { Cashfree } = require('cashfree-pg');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cashfree configuration
Cashfree.XClientId = process.env.CASHFREE_CLIENT_ID;
Cashfree.XClientSecret = process.env.CASHFREE_CLIENT_SECRET;
Cashfree.XEnvironment = Cashfree.Environment.PRODUCTION; // Using production environment for live payments

// In-memory storage for subscriptions (replace with database in production)
const subscriptions = new Map();
const orders = new Map();

// Subscription plans
const SUBSCRIPTION_PLANS = {
  'premium_monthly': {
    name: 'Premium Monthly',
    price: 99,
    duration: 30,
    features: ['Ad-free experience', 'Group video chat', 'One-on-one rooms', 'Priority support']
  },
  'premium_yearly': {
    name: 'Premium Yearly',
    price: 999,
    duration: 365,
    features: ['Ad-free experience', 'Group video chat', 'One-on-one rooms', 'Priority support', '2 months free']
  },
  'pro_monthly': {
    name: 'Pro Monthly',
    price: 199,
    duration: 30,
    features: ['All Premium features', 'Priority matching', 'Extended group rooms (20 people)', 'Custom room themes', 'Analytics dashboard']
  }
};

// Generate unique order ID
function generateOrderId() {
  const uniqueId = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256');
  hash.update(uniqueId);
  return hash.digest('hex').substr(0, 12);
}

// Calculate subscription expiry date
function calculateExpiryDate(duration) {
  const now = new Date();
  const expiryDate = new Date(now.getTime() + (duration * 24 * 60 * 60 * 1000));
  return expiryDate;
}

// Health check
app.get('/', (req, res) => {
  res.json({ 
    message: 'VideoMeet Subscription Server', 
    status: 'running',
    timestamp: new Date().toISOString()
  });
});

// Create subscription payment
app.post('/create-subscription', async (req, res) => {
  try {
    const { planId, customerDetails, amount, duration } = req.body;

    // Validate plan
    const plan = SUBSCRIPTION_PLANS[planId];
    if (!plan) {
      return res.status(400).json({ error: 'Invalid subscription plan' });
    }

    // Validate customer details
    if (!customerDetails || !customerDetails.id || !customerDetails.email) {
      return res.status(400).json({ error: 'Invalid customer details' });
    }

    const orderId = generateOrderId();

    // Store order details
    orders.set(orderId, {
      planId,
      customerId: customerDetails.id,
      amount,
      duration,
      status: 'pending',
      createdAt: new Date()
    });

    // Create Cashfree order
    const request = {
      order_amount: amount,
      order_currency: 'INR',
      order_id: orderId,
      customer_details: {
        customer_id: customerDetails.id,
        customer_phone: customerDetails.phone || '9999999999',
        customer_name: customerDetails.name,
        customer_email: customerDetails.email
      },
      order_meta: {
        subscription_plan: planId,
        plan_name: plan.name,
        duration: duration
      }
    };

    const response = await Cashfree.PGCreateOrder("2023-08-01", request);
    
    res.json({
      payment_session_id: response.data.payment_session_id,
      order_id: orderId,
      order_amount: amount,
      order_currency: 'INR',
      plan: plan
    });

  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ 
      error: 'Failed to create subscription payment',
      details: error.message 
    });
  }
});

// Verify subscription payment
app.post('/verify-subscription', async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required' });
    }

    // Get order details
    const orderDetails = orders.get(orderId);
    if (!orderDetails) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Fetch payment status from Cashfree
    const response = await Cashfree.PGOrderFetchPayments("2023-08-01", orderId);
    const payments = response.data;

    if (payments && payments.length > 0) {
      const payment = payments[0];
      
      if (payment.payment_status === 'SUCCESS') {
        // Create or update subscription
        const expiryDate = calculateExpiryDate(orderDetails.duration);
        
        const subscription = {
          planId: orderDetails.planId,
          customerId: orderDetails.customerId,
          status: 'active',
          startDate: new Date(),
          expiresAt: expiryDate,
          orderId: orderId,
          amount: orderDetails.amount,
          paymentId: payment.cf_payment_id,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        // Store subscription
        subscriptions.set(orderDetails.customerId, subscription);
        
        // Update order status
        orderDetails.status = 'completed';
        orderDetails.completedAt = new Date();
        orders.set(orderId, orderDetails);

        res.json({
          success: true,
          subscription: {
            planId: subscription.planId,
            expiresAt: subscription.expiresAt.toISOString(),
            status: subscription.status
          }
        });
      } else {
        res.json({
          success: false,
          error: 'Payment not successful',
          payment_status: payment.payment_status
        });
      }
    } else {
      res.json({
        success: false,
        error: 'No payment found for this order'
      });
    }

  } catch (error) {
    console.error('Error verifying subscription:', error);
    res.status(500).json({ 
      error: 'Failed to verify subscription payment',
      details: error.message 
    });
  }
});

// Get subscription status
app.get('/subscription-status/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    
    const subscription = subscriptions.get(userId);
    
    if (!subscription) {
      return res.json({
        subscription: null,
        isActive: false
      });
    }

    // Check if subscription is still active
    const now = new Date();
    const isActive = subscription.expiresAt > now && subscription.status === 'active';

    res.json({
      subscription: {
        planId: subscription.planId,
        status: isActive ? 'active' : 'expired',
        expiresAt: subscription.expiresAt.toISOString(),
        startDate: subscription.startDate.toISOString()
      },
      isActive
    });

  } catch (error) {
    console.error('Error getting subscription status:', error);
    res.status(500).json({ 
      error: 'Failed to get subscription status',
      details: error.message 
    });
  }
});

// Cancel subscription (mark for non-renewal)
app.post('/cancel-subscription', (req, res) => {
  try {
    const { userId } = req.body;
    
    const subscription = subscriptions.get(userId);
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    // Mark subscription as cancelled (will expire naturally)
    subscription.status = 'cancelled';
    subscription.cancelledAt = new Date();
    subscription.updatedAt = new Date();
    
    subscriptions.set(userId, subscription);

    res.json({
      success: true,
      message: 'Subscription cancelled successfully',
      expiresAt: subscription.expiresAt.toISOString()
    });

  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ 
      error: 'Failed to cancel subscription',
      details: error.message 
    });
  }
});

// Get all subscriptions (admin endpoint)
app.get('/admin/subscriptions', (req, res) => {
  try {
    const allSubscriptions = Array.from(subscriptions.entries()).map(([userId, subscription]) => ({
      userId,
      ...subscription,
      expiresAt: subscription.expiresAt.toISOString(),
      startDate: subscription.startDate.toISOString(),
      createdAt: subscription.createdAt.toISOString(),
      updatedAt: subscription.updatedAt.toISOString()
    }));

    res.json({
      subscriptions: allSubscriptions,
      total: allSubscriptions.length,
      active: allSubscriptions.filter(s => s.status === 'active' && new Date(s.expiresAt) > new Date()).length
    });

  } catch (error) {
    console.error('Error getting all subscriptions:', error);
    res.status(500).json({ 
      error: 'Failed to get subscriptions',
      details: error.message 
    });
  }
});

// Webhook endpoint for Cashfree notifications (optional)
app.post('/webhook/cashfree', (req, res) => {
  try {
    const { orderId, orderAmount, paymentStatus, signature } = req.body;
    
    // Verify webhook signature (implement signature verification in production)
    console.log('Webhook received:', { orderId, orderAmount, paymentStatus });
    
    // Handle payment status updates
    if (paymentStatus === 'SUCCESS') {
      // Payment successful - subscription already handled in verify endpoint
      console.log(`Payment successful for order: ${orderId}`);
    } else if (paymentStatus === 'FAILED') {
      // Payment failed - update order status
      const orderDetails = orders.get(orderId);
      if (orderDetails) {
        orderDetails.status = 'failed';
        orderDetails.failedAt = new Date();
        orders.set(orderId, orderDetails);
      }
      console.log(`Payment failed for order: ${orderId}`);
    }

    res.status(200).json({ status: 'received' });

  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Cleanup expired subscriptions (run periodically)
function cleanupExpiredSubscriptions() {
  const now = new Date();
  let cleanedCount = 0;

  for (const [userId, subscription] of subscriptions.entries()) {
    if (subscription.expiresAt < now && subscription.status === 'active') {
      subscription.status = 'expired';
      subscription.updatedAt = new Date();
      subscriptions.set(userId, subscription);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log(`Cleaned up ${cleanedCount} expired subscriptions`);
  }
}

// Run cleanup every hour
setInterval(cleanupExpiredSubscriptions, 60 * 60 * 1000);

const PORT = process.env.PORT || 8001;
app.listen(PORT, () => {
  console.log(`Subscription server running on port ${PORT}`);
  console.log(`Environment: ${Cashfree.XEnvironment}`);
  console.log(`Health check: http://localhost:${PORT}/`);
});
