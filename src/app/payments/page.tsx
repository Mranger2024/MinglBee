"use client";

import { useState } from 'react';
import { ArrowLeft, CreditCard, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { SubscriptionPlans } from '@/components/ui/subscription-plans';
import { useSubscription } from '@/context/SubscriptionProvider';

export default function PaymentsPage() {
  const router = useRouter();
  const { subscriptionStatus } = useSubscription();
  const [userId] = useState(() => Math.random().toString(36).substr(2, 9)); // Generate random user ID for demo

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8">
      <div className="w-full max-w-5xl">
        <button 
          onClick={() => router.back()} 
          className="flex items-center text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </button>

        <div className="glass-card rounded-2xl p-8 backdrop-blur-md">
          <div className="flex items-center justify-center mb-8">
            <div className="h-12 w-12 rounded-full bg-gradient-to-r from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
              <CreditCard className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold ml-3 bg-gradient-to-r from-violet-500 to-purple-600 bg-clip-text text-transparent">
              Subscription Plans
            </h1>
          </div>

          {subscriptionStatus.isActive ? (
            <div className="text-center p-8">
              <div className="h-16 w-16 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center shadow-lg mx-auto mb-4">
                <Shield className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2">You're already subscribed!</h2>
              <p className="text-muted-foreground mb-4">
                You have an active {subscriptionStatus.plan ? String(subscriptionStatus.plan) : 'Premium'} subscription valid until{' '}
                {subscriptionStatus.expiresAt ? new Date(subscriptionStatus.expiresAt).toLocaleDateString() : 'N/A'}
              </p>
              <button
                onClick={() => router.push('/')}
                className="bg-gradient-to-r from-violet-500 to-purple-600 text-white font-semibold py-3 px-6 rounded-xl shadow-md hover:shadow-xl transition-all duration-300"
              >
                Return to Home
              </button>
            </div>
          ) : (
            <>
              <p className="text-center text-muted-foreground mb-8">
                Choose the perfect plan to enhance your VideoMeet experience with premium features
              </p>
              
              <div className="mb-8">
                <SubscriptionPlans 
                userId={userId}
                userName="Demo User" 
                userEmail="user@example.com"
                userPhone="9876543210"
              />
              </div>
              
              <div className="space-y-4 border-t border-gray-200 dark:border-gray-800 pt-6">
                <h3 className="font-semibold text-lg">Why Subscribe?</h3>
                <ul className="space-y-2">
                  <li className="flex items-start">
                    <div className="h-5 w-5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center mr-2 mt-0.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span>Ad-free experience across all VideoMeet features</span>
                  </li>
                  <li className="flex items-start">
                    <div className="h-5 w-5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center mr-2 mt-0.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span>Access to group video chat with up to 12 participants</span>
                  </li>
                  <li className="flex items-start">
                    <div className="h-5 w-5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center mr-2 mt-0.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span>Private one-on-one rooms with extended features</span>
                  </li>
                  <li className="flex items-start">
                    <div className="h-5 w-5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center mr-2 mt-0.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span>Priority support and early access to new features</span>
                  </li>
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
