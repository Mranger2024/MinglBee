"use client";
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  X, 
  Crown, 
  Zap, 
  Clock,
  Star,
  Gift
} from 'lucide-react';
import { useSubscription } from '@/context/SubscriptionProvider';

interface AdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

export const AdModal: React.FC<AdModalProps> = ({
  isOpen,
  onClose,
  onUpgrade
}) => {
  const [countdown, setCountdown] = useState(5);
  const [canSkip, setCanSkip] = useState(false);
  const { adCounter } = useSubscription();

  // Countdown timer
  useEffect(() => {
    if (!isOpen) return;

    setCountdown(5);
    setCanSkip(false);

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanSkip(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const adMessages = [
    {
      title: "Enjoying VideoMeet?",
      subtitle: "Upgrade to Premium for an ad-free experience!",
      icon: <Crown className="h-8 w-8 text-yellow-500" />,
      color: "from-yellow-400 to-orange-500"
    },
    {
      title: "Skip the Wait!",
      subtitle: "Premium users get instant access to all features",
      icon: <Zap className="h-8 w-8 text-blue-500" />,
      color: "from-blue-400 to-indigo-500"
    },
    {
      title: "Unlock Group Chats!",
      subtitle: "Connect with up to 12 people simultaneously",
      icon: <Star className="h-8 w-8 text-purple-500" />,
      color: "from-purple-400 to-pink-500"
    },
    {
      title: "Special Offer!",
      subtitle: "Get 2 months free with yearly subscription",
      icon: <Gift className="h-8 w-8 text-green-500" />,
      color: "from-green-400 to-teal-500"
    }
  ];

  const currentAd = adMessages[adCounter % adMessages.length];

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md mx-auto shadow-2xl border-0 overflow-hidden">
        {/* Header with countdown */}
        <div className={`bg-gradient-to-r ${currentAd.color} p-4 text-white relative`}>
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="bg-white/20 text-white border-0">
              Advertisement
            </Badge>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">
                {canSkip ? 'Skip available' : `${countdown}s`}
              </span>
            </div>
          </div>
          
          {canSkip && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="absolute top-2 right-2 text-white hover:bg-white/20 rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <CardHeader className="text-center pb-4">
          <div className="flex justify-center mb-4">
            {currentAd.icon}
          </div>
          <CardTitle className="text-xl">{currentAd.title}</CardTitle>
          <p className="text-muted-foreground">{currentAd.subtitle}</p>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Features highlight */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <h4 className="font-semibold text-sm">Premium Features:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>✨ No ads between matches</li>
              <li>👥 Group video chat (up to 12 people)</li>
              <li>🔒 Private one-on-one rooms</li>
              <li>⚡ Priority matching</li>
            </ul>
          </div>

          {/* Action buttons */}
          <div className="space-y-3">
            <Button
              onClick={onUpgrade}
              className={`w-full bg-gradient-to-r ${currentAd.color} hover:shadow-lg transition-all duration-300`}
            >
              <Crown className="h-4 w-4 mr-2" />
              Upgrade to Premium
            </Button>

            {canSkip && (
              <Button
                variant="outline"
                onClick={onClose}
                className="w-full"
              >
                Continue with Free Plan
              </Button>
            )}
          </div>

          {/* Progress indicator */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              Match #{adCounter} • Next ad in {3 - (adCounter % 3)} matches
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Simple banner ad component for less intrusive advertising
export const AdBanner: React.FC<{
  onUpgrade: () => void;
  onClose: () => void;
}> = ({ onUpgrade, onClose }) => {
  return (
    <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-3 relative">
      <div className="flex items-center justify-between max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <Crown className="h-5 w-5" />
          <div>
            <p className="font-medium text-sm">Upgrade to Premium</p>
            <p className="text-xs opacity-90">Remove ads and unlock all features</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={onUpgrade}
            className="bg-white text-blue-600 hover:bg-gray-100"
          >
            Upgrade
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
