"use client";
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { cashfreeService, SubscriptionStatus, SubscriptionPlan } from '@/lib/cashfree';

interface SubscriptionContextType {
  subscriptionStatus: SubscriptionStatus;
  isLoading: boolean;
  refreshSubscription: () => Promise<void>;
  hasFeatureAccess: (feature: 'group_chat' | 'private_rooms' | 'ad_free') => boolean;
  showUpgradeModal: boolean;
  setShowUpgradeModal: (show: boolean) => void;
  adCounter: number;
  incrementAdCounter: () => void;
  shouldShowAd: () => boolean;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export const useSubscription = (): SubscriptionContextType => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error("useSubscription must be used within a SubscriptionProvider");
  }
  return context;
};

interface SubscriptionProviderProps {
  children: ReactNode;
  userId: string;
}

export const SubscriptionProvider: React.FC<SubscriptionProviderProps> = ({ 
  children, 
  userId 
}) => {
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>({
    isActive: false,
    plan: null,
    expiresAt: null,
    daysRemaining: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [adCounter, setAdCounter] = useState(0);

  // Load subscription status on mount and when userId changes
  useEffect(() => {
    if (userId) {
      loadSubscriptionStatus();
    }
  }, [userId]);

  // Load ad counter from localStorage
  useEffect(() => {
    const savedCounter = localStorage.getItem(`adCounter_${userId}`);
    if (savedCounter) {
      setAdCounter(parseInt(savedCounter, 10));
    }
  }, [userId]);

  // Save ad counter to localStorage
  useEffect(() => {
    if (userId) {
      localStorage.setItem(`adCounter_${userId}`, adCounter.toString());
    }
  }, [adCounter, userId]);

  const loadSubscriptionStatus = async () => {
    try {
      setIsLoading(true);
      const status = await cashfreeService.getSubscriptionStatus(userId);
      setSubscriptionStatus(status);
    } catch (error) {
      console.error('Error loading subscription status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshSubscription = async () => {
    await loadSubscriptionStatus();
  };

  const hasFeatureAccess = (feature: 'group_chat' | 'private_rooms' | 'ad_free'): boolean => {
    return cashfreeService.hasFeatureAccess(feature, subscriptionStatus);
  };

  const incrementAdCounter = () => {
    setAdCounter(prev => prev + 1);
  };

  const shouldShowAd = (): boolean => {
    // Show ad every 3 matches for free users
    if (hasFeatureAccess('ad_free')) {
      return false;
    }
    return adCounter > 0 && adCounter % 3 === 0;
  };

  // Check for subscription expiry and show warnings
  useEffect(() => {
    if (subscriptionStatus.isActive && subscriptionStatus.daysRemaining <= 3) {
      // Show renewal reminder for subscriptions expiring in 3 days
      console.log(`Subscription expires in ${subscriptionStatus.daysRemaining} days`);
    }
  }, [subscriptionStatus]);

  const value: SubscriptionContextType = {
    subscriptionStatus,
    isLoading,
    refreshSubscription,
    hasFeatureAccess,
    showUpgradeModal,
    setShowUpgradeModal,
    adCounter,
    incrementAdCounter,
    shouldShowAd
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};
