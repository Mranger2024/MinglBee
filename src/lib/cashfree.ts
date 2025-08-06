// Cashfree Payment Integration for Subscription System
import axios from 'axios';

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: number; // in days
  features: string[];
  popular?: boolean;
}

export interface PaymentSession {
  payment_session_id: string;
  order_id: string;
  order_amount: number;
  order_currency: string;
}

export interface SubscriptionStatus {
  isActive: boolean;
  plan: SubscriptionPlan | null;
  expiresAt: Date | null;
  daysRemaining: number;
}

// Subscription plans configuration
export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'premium_monthly',
    name: 'Premium Monthly',
    price: 99,
    duration: 30,
    features: [
      'Ad-free experience',
      'Group video chat',
      'One-on-one rooms',
      'Priority support'
    ]
  },
  {
    id: 'premium_yearly',
    name: 'Premium Yearly',
    price: 999,
    duration: 365,
    features: [
      'Ad-free experience',
      'Group video chat',
      'One-on-one rooms',
      'Priority support',
      '2 months free'
    ],
    popular: true
  },
  {
    id: 'pro_monthly',
    name: 'Pro Monthly',
    price: 199,
    duration: 30,
    features: [
      'All Premium features',
      'Priority matching',
      'Extended group rooms (20 people)',
      'Custom room themes',
      'Analytics dashboard'
    ]
  }
];

class CashfreeService {
  private baseURL: string;

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_PAYMENT_API_URL || 'http://localhost:8001';
  }

  /**
   * Create a payment session for subscription
   */
  async createSubscriptionPayment(
    planId: string,
    customerDetails: {
      id: string;
      name: string;
      email: string;
      phone: string;
    }
  ): Promise<PaymentSession> {
    try {
      const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
      if (!plan) {
        throw new Error('Invalid subscription plan');
      }

      const response = await axios.post(`${this.baseURL}/create-subscription`, {
        planId,
        customerDetails,
        amount: plan.price,
        duration: plan.duration
      });

      return response.data;
    } catch (error) {
      console.error('Error creating subscription payment:', error);
      throw error;
    }
  }

  /**
   * Verify subscription payment
   */
  async verifySubscriptionPayment(orderId: string): Promise<{
    success: boolean;
    subscription?: {
      planId: string;
      expiresAt: string;
      status: string;
    };
  }> {
    try {
      const response = await axios.post(`${this.baseURL}/verify-subscription`, {
        orderId
      });

      return response.data;
    } catch (error) {
      console.error('Error verifying subscription payment:', error);
      throw error;
    }
  }

  /**
   * Get current subscription status
   */
  async getSubscriptionStatus(userId: string): Promise<SubscriptionStatus> {
    try {
      const response = await axios.get(`${this.baseURL}/subscription-status/${userId}`);
      const data = response.data;

      if (!data.subscription) {
        return {
          isActive: false,
          plan: null,
          expiresAt: null,
          daysRemaining: 0
        };
      }

      const expiresAt = new Date(data.subscription.expiresAt);
      const now = new Date();
      const daysRemaining = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const isActive = daysRemaining > 0;

      const plan = SUBSCRIPTION_PLANS.find(p => p.id === data.subscription.planId);

      return {
        isActive,
        plan: plan || null,
        expiresAt,
        daysRemaining: Math.max(0, daysRemaining)
      };
    } catch (error) {
      console.error('Error getting subscription status:', error);
      return {
        isActive: false,
        plan: null,
        expiresAt: null,
        daysRemaining: 0
      };
    }
  }

  /**
   * Cancel subscription (mark for non-renewal)
   */
  async cancelSubscription(userId: string): Promise<boolean> {
    try {
      const response = await axios.post(`${this.baseURL}/cancel-subscription`, {
        userId
      });

      return response.data.success;
    } catch (error) {
      console.error('Error canceling subscription:', error);
      return false;
    }
  }

  /**
   * Get subscription plans
   */
  getSubscriptionPlans(): SubscriptionPlan[] {
    return SUBSCRIPTION_PLANS;
  }

  /**
   * Check if user has access to feature
   */
  hasFeatureAccess(feature: 'group_chat' | 'private_rooms' | 'ad_free', subscriptionStatus: SubscriptionStatus): boolean {
    if (!subscriptionStatus.isActive) {
      return false;
    }

    const featureMap = {
      'group_chat': true, // All paid plans have group chat
      'private_rooms': true, // All paid plans have private rooms
      'ad_free': true // All paid plans are ad-free
    };

    return featureMap[feature] || false;
  }
}

export const cashfreeService = new CashfreeService();
export default cashfreeService;
