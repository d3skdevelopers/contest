import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is not defined');
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2023-10-16',
  appInfo: {
    name: 'D3SK Developers Platform',
    version: '1.0.0',
  },
});

// Helper functions for Stripe operations
export const stripeClient = {
  // Create a payment intent for prize distribution
  async createPrizePaymentIntent(params: {
    amount: number;
    currency: string;
    userId: string;
    challengeId: string;
    metadata?: Record<string, string>;
  }) {
    const { amount, currency, userId, challengeId, metadata = {} } = params;
    
    // Convert amount to cents
    const amountInCents = Math.round(amount * 100);
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency,
      metadata: {
        userId,
        challengeId,
        type: 'prize',
        ...metadata,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });
    
    return {
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    };
  },

  // Create a checkout session for prize payment
  async createPrizeCheckoutSession(params: {
    amount: number;
    currency: string;
    userId: string;
    challengeId: string;
    winnerName: string;
    challengeTitle: string;
    successUrl: string;
    cancelUrl: string;
  }) {
    const {
      amount,
      currency,
      userId,
      challengeId,
      winnerName,
      challengeTitle,
      successUrl,
      cancelUrl,
    } = params;
    
    // Convert amount to cents
    const amountInCents = Math.round(amount * 100);
    
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: `Prize: ${challengeTitle}`,
              description: `Prize payment to ${winnerName} for winning ${challengeTitle}`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId,
        challengeId,
        type: 'prize',
        winnerName,
      },
      customer_email: undefined, // Will be collected during checkout
    });
    
    return {
      sessionId: session.id,
      url: session.url,
    };
  },

  // Verify webhook signature
  verifyWebhookSignature(payload: string, signature: string) {
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      throw new Error('STRIPE_WEBHOOK_SECRET is not defined');
    }
    
    return stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  },

  // Get payment intent details
  async getPaymentIntent(paymentIntentId: string) {
    return stripe.paymentIntents.retrieve(paymentIntentId);
  },

  // Refund a payment
  async refundPayment(paymentIntentId: string, reason?: string) {
    return stripe.refunds.create({
      payment_intent: paymentIntentId,
      reason,
    });
  },

  // Create a transfer to connected account (for future Stripe Connect integration)
  async createTransfer(params: {
    amount: number;
    currency: string;
    destination: string;
    sourceTransaction?: string;
    metadata?: Record<string, string>;
  }) {
    const { amount, currency, destination, sourceTransaction, metadata = {} } = params;
    
    // Convert amount to cents
    const amountInCents = Math.round(amount * 100);
    
    return stripe.transfers.create({
      amount: amountInCents,
      currency,
      destination,
      source_transaction: sourceTransaction,
      metadata,
    });
  },

  // Create a customer for a user
  async createCustomer(params: {
    email: string;
    name?: string;
    metadata?: Record<string, string>;
  }) {
    const { email, name, metadata = {} } = params;
    
    return stripe.customers.create({
      email,
      name,
      metadata,
    });
  },

  // Generate a tax calculation (requires TaxJar integration for full functionality)
  async calculateTax(params: {
    amount: number;
    currency: string;
    customerLocation?: {
      country: string;
      postal_code?: string;
      state?: string;
      city?: string;
    };
  }) {
    // Simplified tax calculation - in production, integrate with TaxJar or Stripe Tax
    const { amount, currency, customerLocation } = params;
    
    // Default to 0% tax for international users, 10% for US users
    let taxRate = 0;
    
    if (customerLocation?.country === 'US') {
      taxRate = 0.10; // 10% tax
    }
    
    const taxAmount = amount * taxRate;
    const totalAmount = amount + taxAmount;
    
    return {
      amount,
      taxAmount,
      totalAmount,
      currency,
      taxRate,
      breakdown: {
        subtotal: amount,
        tax: taxAmount,
        total: totalAmount,
      },
    };
  },
};