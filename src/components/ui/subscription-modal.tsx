"use client";
import React from 'react';
import { useSubscription } from '@/context/SubscriptionProvider';
import { SubscriptionPlans } from './subscription-plans';

export const SubscriptionModal: React.FC = () => {
  const { showUpgradeModal, setShowUpgradeModal } = useSubscription();

  if (!showUpgradeModal) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 overflow-y-auto">
      <div className="min-h-screen py-8">
        <SubscriptionPlans
          userId="user-123" // Replace with actual user ID
          userEmail="user@example.com" // Replace with actual user email
          userName="User Name" // Replace with actual user name
          userPhone="9999999999" // Replace with actual user phone
          onClose={() => setShowUpgradeModal(false)}
        />
      </div>
    </div>
  );
};
