"use client";
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Crown, 
  Users, 
  Lock, 
  Star,
  ArrowRight,
  Zap
} from 'lucide-react';
import { useSubscription } from '@/context/SubscriptionProvider';

interface SubscriptionGuardProps {
  feature: 'group_chat' | 'private_rooms' | 'ad_free';
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showUpgradePrompt?: boolean;
}

export const SubscriptionGuard: React.FC<SubscriptionGuardProps> = ({
  feature,
  children,
  fallback,
  showUpgradePrompt = true
}) => {
  const { hasFeatureAccess, setShowUpgradeModal, subscriptionStatus } = useSubscription();

  // If user has access, render children
  if (hasFeatureAccess(feature)) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback) {
    return <>{fallback}</>;
  }

  // Default upgrade prompt
  if (!showUpgradePrompt) {
    return null;
  }

  const getFeatureInfo = () => {
    switch (feature) {
      case 'group_chat':
        return {
          title: 'Group Video Chat',
          description: 'Connect with up to 12 people in a group video call',
          icon: <Users className="h-8 w-8 text-blue-500" />,
          color: 'from-blue-500 to-indigo-600'
        };
      case 'private_rooms':
        return {
          title: 'Private Rooms',
          description: 'Create private one-on-one video chat rooms',
          icon: <Lock className="h-8 w-8 text-green-500" />,
          color: 'from-green-500 to-teal-600'
        };
      case 'ad_free':
        return {
          title: 'Ad-Free Experience',
          description: 'Enjoy uninterrupted video chats without ads',
          icon: <Zap className="h-8 w-8 text-purple-500" />,
          color: 'from-purple-500 to-pink-600'
        };
      default:
        return {
          title: 'Premium Feature',
          description: 'This feature requires a premium subscription',
          icon: <Crown className="h-8 w-8 text-yellow-500" />,
          color: 'from-yellow-500 to-orange-600'
        };
    }
  };

  const featureInfo = getFeatureInfo();

  return (
    <div className="flex items-center justify-center min-h-[400px] p-4">
      <Card className="w-full max-w-md mx-auto text-center border-2 border-dashed border-gray-300">
        <CardHeader className="pb-4">
          <div className="flex justify-center mb-4">
            {featureInfo.icon}
          </div>
          
          <div className="flex items-center justify-center gap-2 mb-2">
            <Crown className="h-5 w-5 text-yellow-500" />
            <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
              Premium Feature
            </Badge>
          </div>
          
          <CardTitle className="text-xl">{featureInfo.title}</CardTitle>
          <CardDescription className="text-base">
            {featureInfo.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Current plan info */}
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-sm text-muted-foreground">
              Current Plan: <span className="font-medium">Free</span>
            </p>
            {subscriptionStatus.daysRemaining > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                {subscriptionStatus.daysRemaining} days remaining
              </p>
            )}
          </div>

          {/* Premium benefits */}
          <div className="text-left space-y-2">
            <h4 className="font-semibold text-sm">Premium Benefits:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li className="flex items-center gap-2">
                <Star className="h-3 w-3 text-yellow-500" />
                No ads between matches
              </li>
              <li className="flex items-center gap-2">
                <Star className="h-3 w-3 text-yellow-500" />
                Group video chat (up to 12 people)
              </li>
              <li className="flex items-center gap-2">
                <Star className="h-3 w-3 text-yellow-500" />
                Private one-on-one rooms
              </li>
              <li className="flex items-center gap-2">
                <Star className="h-3 w-3 text-yellow-500" />
                Priority customer support
              </li>
            </ul>
          </div>

          {/* Upgrade button */}
          <Button
            onClick={() => setShowUpgradeModal(true)}
            className={`w-full bg-gradient-to-r ${featureInfo.color} hover:shadow-lg transition-all duration-300`}
          >
            <Crown className="h-4 w-4 mr-2" />
            Upgrade to Premium
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>

          {/* Pricing info */}
          <p className="text-xs text-muted-foreground">
            Starting from ₹99/month • Cancel anytime
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

// Inline subscription prompt for smaller spaces
export const InlineSubscriptionPrompt: React.FC<{
  feature: 'group_chat' | 'private_rooms' | 'ad_free';
  compact?: boolean;
}> = ({ feature, compact = false }) => {
  const { setShowUpgradeModal } = useSubscription();

  const getFeatureText = () => {
    switch (feature) {
      case 'group_chat':
        return 'Group Chat';
      case 'private_rooms':
        return 'Private Rooms';
      case 'ad_free':
        return 'Ad-Free Experience';
      default:
        return 'Premium Feature';
    }
  };

  if (compact) {
    return (
      <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-yellow-600" />
            <span className="text-sm font-medium text-yellow-800">
              {getFeatureText()} requires Premium
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => setShowUpgradeModal(true)}
            className="bg-yellow-600 hover:bg-yellow-700 text-white"
          >
            Upgrade
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Card className="border-yellow-200 bg-gradient-to-r from-yellow-50 to-orange-50">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Crown className="h-6 w-6 text-yellow-600" />
            <div>
              <h4 className="font-semibold text-yellow-800">
                {getFeatureText()} - Premium Feature
              </h4>
              <p className="text-sm text-yellow-700">
                Upgrade to access this feature and remove ads
              </p>
            </div>
          </div>
          <Button
            onClick={() => setShowUpgradeModal(true)}
            className="bg-yellow-600 hover:bg-yellow-700 text-white"
          >
            <Crown className="h-4 w-4 mr-2" />
            Upgrade
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
