"use client";
import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Check, 
  Crown, 
  Star, 
  Zap, 
  Shield, 
  Users, 
  MessageSquare,
  TrendingUp,
  X
} from 'lucide-react';
import { cashfreeService, SubscriptionPlan } from '@/lib/cashfree';
import { useSubscription } from '@/context/SubscriptionProvider';
import { load, CheckoutResult, CheckoutOptions } from '@cashfreepayments/cashfree-js';

interface SubscriptionPlansProps {
  userId: string;
  userEmail: string;
  userName: string;
  userPhone: string;
  onClose?: () => void;
}

export const SubscriptionPlans: React.FC<SubscriptionPlansProps> = ({
  userId,
  userEmail,
  userName,
  userPhone,
  onClose
}) => {
  const { refreshSubscription } = useSubscription();
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plans = cashfreeService.getSubscriptionPlans();

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    try {
      setIsProcessing(plan.id);
      setError(null);

      // Initialize Cashfree SDK with production mode
      const cashfree = await load({
        mode: "production" // Using production environment for live payments
      });

      console.log("Cashfree SDK initialized in production mode");

      // Create payment session with detailed error handling
      let paymentSession;
      try {
        paymentSession = await cashfreeService.createSubscriptionPayment(
          plan.id,
          {
            id: userId,
            name: userName,
            email: userEmail,
            phone: userPhone
          }
        );
        console.log("Payment session created successfully:", paymentSession);
      } catch (sessionError: any) {
        console.error("Payment session creation failed:", sessionError);
        if (sessionError?.response?.data) {
          console.error("API error details:", sessionError.response.data);
          setError(`Payment initialization failed: ${sessionError.response.data.message || 'Unknown error'}`);
        } else {
          setError('Failed to initialize payment. Please try again later.');
        }
        return;
      }

      // Validate payment session ID
      if (!paymentSession?.payment_session_id) {
        console.error("Invalid payment session - missing payment_session_id", paymentSession);
        setError('Invalid payment session. Please try again.');
        return;
      }

      // Open payment modal with proper error handling
      const checkoutOptions: CheckoutOptions = {
        paymentSessionId: paymentSession.payment_session_id,
        redirectTarget: "_modal"
      };

      try {
        const result = await cashfree.checkout(checkoutOptions);
        console.log("Payment checkout completed:", result);
        
        // Verify payment
        const verification = await cashfreeService.verifySubscriptionPayment(
          paymentSession.order_id
        );
        console.log("Payment verification result:", verification);

        if (verification.success) {
          // Refresh subscription status
          await refreshSubscription();
          
          // Show success message
          alert(`Successfully subscribed to ${plan.name}!`);
          
          // Close modal
          if (onClose) onClose();
        } else {
          setError('Payment verification failed. Please contact support.');
        }
      } catch (checkoutError: any) {
        console.error("Checkout error:", checkoutError);
        // Handle specific checkout errors
        if (checkoutError?.data?.error) {
          setError(`Payment failed: ${checkoutError.data.error.message || 'Unknown error'}`);
        } else {
          setError('Payment process was interrupted. Please try again.');
        }
      }
    } catch (error) {
      console.error('Subscription error:', error);
      setError('Failed to process subscription. Please try again.');
    } finally {
      setIsProcessing(null);
    }
  };

  const getPlanIcon = (planId: string) => {
    if (planId.includes('pro')) return <Crown className="h-6 w-6" />;
    if (planId.includes('yearly')) return <Star className="h-6 w-6" />;
    return <Zap className="h-6 w-6" />;
  };

  const getPlanColor = (planId: string) => {
    if (planId.includes('pro')) return 'from-purple-500 to-pink-600';
    if (planId.includes('yearly')) return 'from-green-500 to-teal-600';
    return 'from-blue-500 to-indigo-600';
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex-1" />
          <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Choose Your Plan
          </h2>
          {onClose && (
            <div className="flex-1 flex justify-end">
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>
        <p className="text-muted-foreground text-lg">
          Unlock premium features and enjoy an ad-free experience
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">
            {error}
          </AlertDescription>
        </Alert>
      )}

      {/* Free Plan Info */}
      <Card className="mb-6 border-gray-200 bg-gray-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-gray-600" />
            Free Plan
          </CardTitle>
          <CardDescription>
            What you get with the free plan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Random video chat</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Anonymous voice chat</span>
            </div>
            <div className="flex items-center gap-2 text-orange-600">
              <TrendingUp className="h-4 w-4" />
              <span>Ads every 3 matches</span>
            </div>
            <div className="flex items-center gap-2 text-gray-500">
              <X className="h-4 w-4" />
              <span>No group chat access</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Premium Plans */}
      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card 
            key={plan.id} 
            className={`relative overflow-hidden border-2 transition-all duration-300 hover:shadow-xl ${
              plan.popular ? 'border-primary shadow-lg scale-105' : 'border-gray-200 hover:border-primary/50'
            }`}
          >
            {plan.popular && (
              <div className="absolute top-0 right-0 bg-gradient-to-r from-primary to-secondary text-white px-3 py-1 text-sm font-medium">
                Most Popular
              </div>
            )}
            
            <CardHeader className="text-center">
              <div className={`w-12 h-12 rounded-full bg-gradient-to-r ${getPlanColor(plan.id)} flex items-center justify-center text-white mx-auto mb-4`}>
                {getPlanIcon(plan.id)}
              </div>
              
              <CardTitle className="text-xl">{plan.name}</CardTitle>
              
              <div className="text-3xl font-bold">
                ₹{plan.price}
                <span className="text-sm font-normal text-muted-foreground">
                  /{plan.duration === 365 ? 'year' : 'month'}
                </span>
              </div>
              
              {plan.duration === 365 && (
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  Save ₹189
                </Badge>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Features */}
              <div className="space-y-3">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                    <span className="text-sm">{feature}</span>
                  </div>
                ))}
              </div>

              {/* Subscribe Button */}
              <Button
                onClick={() => handleSubscribe(plan)}
                disabled={isProcessing === plan.id}
                className={`w-full bg-gradient-to-r ${getPlanColor(plan.id)} hover:shadow-lg transition-all duration-300`}
              >
                {isProcessing === plan.id ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Processing...
                  </div>
                ) : (
                  `Subscribe to ${plan.name}`
                )}
              </Button>

              {/* Additional Info */}
              <div className="text-xs text-center text-muted-foreground">
                <Shield className="h-3 w-3 inline mr-1" />
                Secure payment via Cashfree
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Features Comparison */}
      <div className="mt-12">
        <h3 className="text-xl font-semibold text-center mb-6">Feature Comparison</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="border border-gray-200 p-3 text-left">Feature</th>
                <th className="border border-gray-200 p-3 text-center">Free</th>
                <th className="border border-gray-200 p-3 text-center">Premium</th>
                <th className="border border-gray-200 p-3 text-center">Pro</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-200 p-3">Random Video Chat</td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-200 p-3">Group Video Chat</td>
                <td className="border border-gray-200 p-3 text-center"><X className="h-4 w-4 text-red-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
              </tr>
              <tr>
                <td className="border border-gray-200 p-3">Private Rooms</td>
                <td className="border border-gray-200 p-3 text-center"><X className="h-4 w-4 text-red-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-200 p-3">Ad-free Experience</td>
                <td className="border border-gray-200 p-3 text-center"><X className="h-4 w-4 text-red-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
                <td className="border border-gray-200 p-3 text-center"><Check className="h-4 w-4 text-green-500 mx-auto" /></td>
              </tr>
              <tr>
                <td className="border border-gray-200 p-3">Group Size Limit</td>
                <td className="border border-gray-200 p-3 text-center">-</td>
                <td className="border border-gray-200 p-3 text-center">12 people</td>
                <td className="border border-gray-200 p-3 text-center">20 people</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
