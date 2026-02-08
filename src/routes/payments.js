const express = require('express');
const Stripe = require('stripe');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../utils/logger');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const prisma = new PrismaClient();
const router = express.Router();

// Pricing plans
const PLANS = {
  basic: {
    name: 'Basic Plan',
    price: 2900, // $29.00 AUD
    interval: 'month',
    features: ['Up to 5 properties', 'Document storage', 'Basic analytics']
  },
  professional: {
    name: 'Professional Plan',
    price: 7900, // $79.00 AUD
    interval: 'month',
    features: ['Unlimited properties', 'Premium analytics', 'Professional marketplace', 'Priority support']
  },
  enterprise: {
    name: 'Enterprise Plan',
    price: 19900, // $199.00 AUD
    interval: 'month',
    features: ['Everything in Professional', 'API access', 'Custom integrations', 'Dedicated account manager']
  }
};

// Create payment intent for subscription
router.post('/create-subscription', authenticateToken, async (req, res) => {
  try {
    const { plan, paymentMethodId } = req.body;

    if (!PLANS[plan]) {
      return res.status(400).json({ error: 'Invalid plan selected' });
    }

    // Create or retrieve Stripe customer
    let customer;
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    // Check if user already has a Stripe customer ID stored (would need to add this field to schema)
    customer = await stripe.customers.create({
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
      payment_method: paymentMethodId,
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    // Create subscription
    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{
        price_data: {
          currency: 'aud',
          product_data: {
            name: PLANS[plan].name,
            description: PLANS[plan].features.join(', ')
          },
          recurring: {
            interval: PLANS[plan].interval,
          },
          unit_amount: PLANS[plan].price,
        },
      }],
      payment_settings: {
        payment_method_types: ['card'],
        save_default_payment_method: 'on_subscription',
      },
      expand: ['latest_invoice.payment_intent'],
    });

    // Record transaction
    await prisma.transaction.create({
      data: {
        userId: req.user.id,
        type: 'subscription',
        amount: PLANS[plan].price / 100,
        currency: 'AUD',
        stripePaymentId: subscription.latest_invoice.payment_intent.id,
        status: 'completed',
        description: `${PLANS[plan].name} subscription`,
        metadata: {
          plan,
          subscriptionId: subscription.id,
          customerId: customer.id
        }
      }
    });

    logger.info(`Subscription created for user ${req.user.id}: ${plan}`);

    res.json({
      subscriptionId: subscription.id,
      clientSecret: subscription.latest_invoice.payment_intent.client_secret,
      status: subscription.status
    });
  } catch (error) {
    logger.error('Subscription creation error:', error);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});

// Create payment intent for one-time payment
router.post('/create-payment-intent', authenticateToken, async (req, res) => {
  try {
    const { amount, description, metadata } = req.body;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: 'aud',
      description,
      metadata: {
        userId: req.user.id,
        ...metadata
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Record transaction
    await prisma.transaction.create({
      data: {
        userId: req.user.id,
        type: metadata?.type || 'professional-fee',
        amount,
        currency: 'AUD',
        stripePaymentId: paymentIntent.id,
        status: 'pending',
        description,
        metadata
      }
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });
  } catch (error) {
    logger.error('Payment intent creation error:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Webhook handler for Stripe events
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    logger.error('Webhook signature verification failed:', err);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle different event types
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      await prisma.transaction.updateMany({
        where: { stripePaymentId: paymentIntent.id },
        data: { status: 'completed' }
      });
      logger.info(`Payment succeeded: ${paymentIntent.id}`);
      break;

    case 'payment_intent.payment_failed':
      const failedPayment = event.data.object;
      await prisma.transaction.updateMany({
        where: { stripePaymentId: failedPayment.id },
        data: { status: 'failed' }
      });
      logger.warn(`Payment failed: ${failedPayment.id}`);
      break;

    case 'customer.subscription.deleted':
      const deletedSubscription = event.data.object;
      logger.info(`Subscription cancelled: ${deletedSubscription.id}`);
      break;

    default:
      logger.info(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

// Get transaction history
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    res.json({ transactions });
  } catch (error) {
    logger.error('Get transactions error:', error);
    res.status(500).json({ error: 'Failed to retrieve transactions' });
  }
});

// Get available plans
router.get('/plans', (req, res) => {
  res.json({ plans: PLANS });
});

// Cancel subscription
router.post('/cancel-subscription', authenticateToken, async (req, res) => {
  try {
    const { subscriptionId } = req.body;

    const subscription = await stripe.subscriptions.cancel(subscriptionId);

    logger.info(`Subscription cancelled: ${subscriptionId}`);

    res.json({
      message: 'Subscription cancelled successfully',
      subscription
    });
  } catch (error) {
    logger.error('Subscription cancellation error:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

module.exports = router;
