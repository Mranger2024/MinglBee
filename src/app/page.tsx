"use client";
// pages/index.js - Home page with room creation
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Video, Users, ArrowRight, Plus, Users2, CreditCard } from 'lucide-react';
import { useSubscription } from '@/context/SubscriptionProvider';

export default function Home() {
  const router = useRouter();
  const [roomId, setRoomId] = useState('');
  const { subscriptionStatus } = useSubscription();

  const createRoom = () => {
    const newRoomId = Math.random().toString(36).substr(2, 9);
    router.push(`/room/${newRoomId}`);
  };

  const joinRoom = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (roomId.trim()) {
      router.push(`/room/${roomId}`);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <div className="max-w-md w-full glass-card rounded-2xl p-8 backdrop-blur-md">
        <div className="flex items-center justify-center mb-6">
          <div className="h-12 w-12 rounded-full bg-gradient-primary flex items-center justify-center shadow-lg">
            <Video className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold ml-3 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">VideoMeet</h1>
        </div>
        
        <p className="text-center text-muted-foreground mb-8">Connect with anyone, anywhere with high-quality video conferencing</p>

        <div className="space-y-4">
          <button
            onClick={createRoom}
            className="w-full bg-gradient-primary text-white font-semibold py-3 px-4 rounded-xl shadow-md hover:shadow-xl transition-all duration-300 flex items-center justify-center group floating-button"
          >
            <Plus className="h-5 w-5 mr-2 group-hover:rotate-90 transition-transform duration-300" />
            Create New Room
          </button>

          <button
            onClick={() => router.push('/random')}
            className="w-full bg-gradient-secondary text-white font-semibold py-3 px-4 rounded-xl shadow-md hover:shadow-xl transition-all duration-300 flex items-center justify-center floating-button"
          >
            <Users className="h-5 w-5 mr-2" />
            Random Video Chat
          </button>

          <button
            onClick={() => router.push('/group')}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold py-3 px-4 rounded-xl shadow-md hover:shadow-xl transition-all duration-300 flex items-center justify-center floating-button"
          >
            <Users2 className="h-5 w-5 mr-2" />
            Group Video Chat
          </button>

          <button
            onClick={() => router.push('/payments')}
            className="w-full bg-gradient-to-r from-violet-500 to-purple-600 text-white font-semibold py-3 px-4 rounded-xl shadow-md hover:shadow-xl transition-all duration-300 flex items-center justify-center floating-button"
          >
            <CreditCard className="h-5 w-5 mr-2" />
            {subscriptionStatus.isActive 
              ? `Manage Subscription (${subscriptionStatus.plan})` 
              : 'Upgrade to Premium'}
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300 dark:border-gray-700"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white dark:bg-gray-900 text-muted-foreground glass-effect rounded-full px-4 py-1">or join existing</span>
            </div>
          </div>

          <form onSubmit={joinRoom} className="space-y-4">
            <div className="relative">
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter Room ID"
                className="w-full border border-input bg-white/50 backdrop-blur-sm rounded-xl p-3 pl-4 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all duration-300"
              />
              <button
                type="submit"
                disabled={!roomId.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-primary text-white p-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors duration-300"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
        
        <p className="text-xs text-center text-muted-foreground mt-8">Secure, encrypted video conferencing</p>
      </div>
    </div>
  );
}