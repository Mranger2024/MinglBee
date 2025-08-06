"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useSocket } from '@/context/SocketProvider';
import { useSubscription } from '@/context/SubscriptionProvider';
import { SubscriptionGuard, InlineSubscriptionPrompt } from '@/components/ui/subscription-guard';
import {
    Users,
    Plus,
    ArrowRight,
    Video,
    MessageSquare,
    Monitor,
    Shield,
    Clock,
    Globe,
    Copy,
    Check,
    Crown,
    Star,
    AlertCircle
} from "lucide-react";

interface ActiveRoom {
    id: string;
    name: string;
    participantCount: number;
    maxParticipants: number;
    createdAt: Date;
    isPublic: boolean;
}

const EnhancedGroupLobbyPage = () => {
    const router = useRouter();
    const socket = useSocket();
    const { hasFeatureAccess, subscriptionStatus, setShowUpgradeModal } = useSubscription();
    
    const [roomName, setRoomName] = useState('');
    const [roomId, setRoomId] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    const [activeRooms, setActiveRooms] = useState<ActiveRoom[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

    // Generate random room ID
    const generateRoomId = () => {
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    };

    // Create new room (requires subscription)
    const createRoom = async () => {
        if (!hasFeatureAccess('group_chat')) {
            setShowUpgradeModal(true);
            return;
        }

        if (!roomName.trim()) {
            setError('Please enter a room name');
            return;
        }

        setIsCreating(true);
        setError(null);

        try {
            const newRoomId = generateRoomId();
            
            if (socket) {
                // Create room on server
                socket.emit('create-group-room', {
                    roomId: newRoomId,
                    roomName: roomName.trim(),
                    maxParticipants: subscriptionStatus.plan?.id === 'pro_monthly' ? 20 : 12,
                    isPublic: true
                });

                // Navigate to the room
                router.push(`/group/${newRoomId}`);
            } else {
                setError('Connection not established. Please try again.');
            }
        } catch (error) {
            console.error('Error creating room:', error);
            setError('Failed to create room. Please try again.');
        } finally {
            setIsCreating(false);
        }
    };

    // Join existing room (requires subscription)
    const joinRoom = async () => {
        if (!hasFeatureAccess('group_chat')) {
            setShowUpgradeModal(true);
            return;
        }

        if (!roomId.trim()) {
            setError('Please enter a room ID');
            return;
        }

        setIsJoining(true);
        setError(null);

        try {
            if (socket) {
                // Check if room exists
                socket.emit('check-group-room', { roomId: roomId.trim() });
                
                // Listen for room check response
                socket.once('room-check-response', (response: { exists: boolean; isFull: boolean }) => {
                    if (response.exists && !response.isFull) {
                        router.push(`/group/${roomId.trim()}`);
                    } else if (response.isFull) {
                        setError('Room is full. Please try another room.');
                    } else {
                        setError('Room not found. Please check the room ID.');
                    }
                    setIsJoining(false);
                });
            } else {
                setError('Connection not established. Please try again.');
                setIsJoining(false);
            }
        } catch (error) {
            console.error('Error joining room:', error);
            setError('Failed to join room. Please try again.');
            setIsJoining(false);
        }
    };

    // Copy room ID to clipboard
    const copyRoomId = async (id: string) => {
        try {
            const roomLink = `${window.location.origin}/group/${id}`;
            await navigator.clipboard.writeText(roomLink);
            setCopiedRoomId(id);
            setTimeout(() => setCopiedRoomId(null), 2000);
        } catch (error) {
            console.error('Failed to copy room link:', error);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-950 dark:to-purple-950">
            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-3 mb-4">
                        <div className="h-12 w-12 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
                            <Users className="h-6 w-6 text-white" />
                        </div>
                        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                            Group Video Chat
                        </h1>
                        {subscriptionStatus.isActive && (
                            <Crown className="h-6 w-6 text-yellow-500" />
                        )}
                    </div>
                    <p className="text-muted-foreground text-lg">
                        Create or join group video calls with multiple participants
                    </p>
                    {!hasFeatureAccess('group_chat') && (
                        <div className="mt-4">
                            <InlineSubscriptionPrompt feature="group_chat" />
                        </div>
                    )}
                </div>

                {/* Error Alert */}
                {error && (
                    <Alert className="mb-6 max-w-2xl mx-auto border-red-200 bg-red-50">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-red-800">
                            {error}
                        </AlertDescription>
                    </Alert>
                )}

                {/* Main Content */}
                <div className="max-w-4xl mx-auto">
                    <div className="grid md:grid-cols-2 gap-8 mb-12">
                        {/* Create Room */}
                        <SubscriptionGuard 
                            feature="group_chat"
                            fallback={
                                <Card className="glass-card backdrop-blur-md border-2 border-dashed border-gray-300">
                                    <CardHeader className="text-center">
                                        <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center mx-auto mb-4">
                                            <Plus className="h-6 w-6 text-gray-400" />
                                        </div>
                                        <CardTitle className="text-gray-500">Create Room</CardTitle>
                                        <CardDescription>Premium feature</CardDescription>
                                    </CardHeader>
                                    <CardContent className="text-center">
                                        <Button 
                                            onClick={() => setShowUpgradeModal(true)}
                                            className="bg-gradient-to-r from-yellow-500 to-orange-600"
                                        >
                                            <Crown className="h-4 w-4 mr-2" />
                                            Upgrade to Create Rooms
                                        </Button>
                                    </CardContent>
                                </Card>
                            }
                        >
                            <Card className="glass-card backdrop-blur-md border-0 shadow-xl">
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <div className="h-10 w-10 rounded-full bg-gradient-to-r from-green-500 to-teal-600 flex items-center justify-center">
                                            <Plus className="h-5 w-5 text-white" />
                                        </div>
                                        <div>
                                            <CardTitle>Create New Room</CardTitle>
                                            <CardDescription>Start a new group video call</CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div>
                                        <Input
                                            placeholder="Enter room name"
                                            value={roomName}
                                            onChange={(e) => setRoomName(e.target.value)}
                                            className="bg-white/50 backdrop-blur-sm border-gray-200"
                                        />
                                    </div>
                                    <Button
                                        onClick={createRoom}
                                        disabled={isCreating || !roomName.trim()}
                                        className="w-full bg-gradient-to-r from-green-500 to-teal-600 hover:from-green-600 hover:to-teal-700"
                                    >
                                        {isCreating ? (
                                            <div className="flex items-center gap-2">
                                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                Creating...
                                            </div>
                                        ) : (
                                            <>
                                                <Plus className="mr-2 h-4 w-4" />
                                                Create Room
                                            </>
                                        )}
                                    </Button>
                                    {subscriptionStatus.plan?.id === 'pro_monthly' && (
                                        <div className="text-xs text-center text-muted-foreground">
                                            <Star className="h-3 w-3 inline mr-1" />
                                            Pro: Up to 20 participants
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </SubscriptionGuard>

                        {/* Join Room */}
                        <SubscriptionGuard 
                            feature="group_chat"
                            fallback={
                                <Card className="glass-card backdrop-blur-md border-2 border-dashed border-gray-300">
                                    <CardHeader className="text-center">
                                        <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center mx-auto mb-4">
                                            <ArrowRight className="h-6 w-6 text-gray-400" />
                                        </div>
                                        <CardTitle className="text-gray-500">Join Room</CardTitle>
                                        <CardDescription>Premium feature</CardDescription>
                                    </CardHeader>
                                    <CardContent className="text-center">
                                        <Button 
                                            onClick={() => setShowUpgradeModal(true)}
                                            className="bg-gradient-to-r from-yellow-500 to-orange-600"
                                        >
                                            <Crown className="h-4 w-4 mr-2" />
                                            Upgrade to Join Rooms
                                        </Button>
                                    </CardContent>
                                </Card>
                            }
                        >
                            <Card className="glass-card backdrop-blur-md border-0 shadow-xl">
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center">
                                            <ArrowRight className="h-5 w-5 text-white" />
                                        </div>
                                        <div>
                                            <CardTitle>Join Existing Room</CardTitle>
                                            <CardDescription>Enter a room ID to join</CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div>
                                        <Input
                                            placeholder="Enter room ID"
                                            value={roomId}
                                            onChange={(e) => setRoomId(e.target.value)}
                                            className="bg-white/50 backdrop-blur-sm border-gray-200"
                                        />
                                    </div>
                                    <Button
                                        onClick={joinRoom}
                                        disabled={isJoining || !roomId.trim()}
                                        className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                                    >
                                        {isJoining ? (
                                            <div className="flex items-center gap-2">
                                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                Joining...
                                            </div>
                                        ) : (
                                            <>
                                                <ArrowRight className="mr-2 h-4 w-4" />
                                                Join Room
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>
                        </SubscriptionGuard>
                    </div>

                    {/* Active Rooms */}
                    {hasFeatureAccess('group_chat') && activeRooms.length > 0 && (
                        <div className="mb-12">
                            <h2 className="text-2xl font-bold text-gray-900 text-center mb-6">Active Rooms</h2>
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {activeRooms.map((room) => (
                                    <Card key={room.id} className="glass-card backdrop-blur-md border-0 shadow-lg hover:shadow-xl transition-shadow">
                                        <CardHeader className="pb-2">
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="text-lg truncate">{room.name}</CardTitle>
                                                {room.isPublic && <Globe className="h-4 w-4 text-green-500" />}
                                            </div>
                                            <CardDescription className="flex items-center gap-4 text-sm">
                                                <span className="flex items-center gap-1">
                                                    <Users className="h-3 w-3" />
                                                    {room.participantCount}/{room.maxParticipants}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Clock className="h-3 w-3" />
                                                    {new Date(room.createdAt).toLocaleTimeString()}
                                                </span>
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="pt-0">
                                            <div className="flex space-x-2">
                                                <Button
                                                    onClick={() => router.push(`/group/${room.id}`)}
                                                    disabled={room.participantCount >= room.maxParticipants}
                                                    className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
                                                    size="sm"
                                                >
                                                    <ArrowRight className="h-3 w-3 mr-1" />
                                                    Join
                                                </Button>
                                                <Button
                                                    onClick={() => copyRoomId(room.id)}
                                                    variant="outline"
                                                    size="sm"
                                                    className="border-gray-200 hover:bg-gray-50"
                                                >
                                                    {copiedRoomId === room.id ? (
                                                        <Check className="h-3 w-3" />
                                                    ) : (
                                                        <Copy className="h-3 w-3" />
                                                    )}
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Features */}
                    <div className="max-w-4xl mx-auto mt-16">
                        <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">Features</h2>
                        <div className="grid md:grid-cols-3 gap-8">
                            <div className="text-center">
                                <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full p-3 w-12 h-12 mx-auto mb-4">
                                    <Video className="h-6 w-6 text-white" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">HD Video Calls</h3>
                                <p className="text-gray-600">
                                    Crystal clear video quality with up to {subscriptionStatus.plan?.id === 'pro_monthly' ? '20' : '12'} participants
                                </p>
                            </div>
                            
                            <div className="text-center">
                                <div className="bg-gradient-to-r from-purple-500 to-pink-600 rounded-full p-3 w-12 h-12 mx-auto mb-4">
                                    <MessageSquare className="h-6 w-6 text-white" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">Group Chat</h3>
                                <p className="text-gray-600">Real-time messaging with all participants</p>
                            </div>
                            
                            <div className="text-center">
                                <div className="bg-gradient-to-r from-green-500 to-teal-600 rounded-full p-3 w-12 h-12 mx-auto mb-4">
                                    <Monitor className="h-6 w-6 text-white" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">Screen Sharing</h3>
                                <p className="text-gray-600">Share your screen with all participants</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EnhancedGroupLobbyPage;
