"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useSocket } from '@/context/SocketProvider';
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
    Check
} from "lucide-react";

interface ActiveRoom {
    id: string;
    name: string;
    participantCount: number;
    maxParticipants: number;
    createdAt: Date;
    isPublic: boolean;
}

const GroupLobbyPage = () => {
    const router = useRouter();
    const socket = useSocket();
    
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

    // Create new room
    const createRoom = async () => {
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
                    maxParticipants: 12,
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

    // Join existing room
    const joinRoom = async () => {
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

    // Fetch active rooms
    useEffect(() => {
        if (socket) {
            socket.emit('get-active-rooms');
            
            socket.on('active-rooms', (rooms: ActiveRoom[]) => {
                setActiveRooms(rooms);
            });

            return () => {
                socket.off('active-rooms');
            };
        }
    }, [socket]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="text-center mb-12">
                    <div className="flex items-center justify-center mb-4">
                        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full p-3">
                            <Users className="h-8 w-8 text-white" />
                        </div>
                    </div>
                    <h1 className="text-4xl font-bold text-gray-900 mb-4">Group Video Chat</h1>
                    <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                        Connect with multiple people in high-quality video conferences. 
                        Create your own room or join an existing one.
                    </p>
                </div>

                {/* Error Alert */}
                {error && (
                    <div className="max-w-2xl mx-auto mb-8">
                        <Alert className="bg-red-50 border-red-200">
                            <AlertDescription className="text-red-800">
                                {error}
                            </AlertDescription>
                        </Alert>
                    </div>
                )}

                {/* Main Actions */}
                <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-12">
                    {/* Create Room */}
                    <Card className="glass-card backdrop-blur-sm border-white/20 shadow-xl">
                        <CardHeader>
                            <CardTitle className="flex items-center space-x-2">
                                <Plus className="h-5 w-5 text-indigo-600" />
                                <span>Create New Room</span>
                            </CardTitle>
                            <CardDescription>
                                Start a new group video chat and invite others to join
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Room Name
                                </label>
                                <Input
                                    type="text"
                                    placeholder="Enter room name..."
                                    value={roomName}
                                    onChange={(e) => setRoomName(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && createRoom()}
                                    className="w-full"
                                />
                            </div>
                            <Button
                                onClick={createRoom}
                                disabled={isCreating || !roomName.trim()}
                                className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
                            >
                                {isCreating ? (
                                    <div className="flex items-center space-x-2">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                        <span>Creating...</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center space-x-2">
                                        <Plus className="h-4 w-4" />
                                        <span>Create Room</span>
                                    </div>
                                )}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Join Room */}
                    <Card className="glass-card backdrop-blur-sm border-white/20 shadow-xl">
                        <CardHeader>
                            <CardTitle className="flex items-center space-x-2">
                                <ArrowRight className="h-5 w-5 text-purple-600" />
                                <span>Join Existing Room</span>
                            </CardTitle>
                            <CardDescription>
                                Enter a room ID to join an ongoing group chat
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Room ID
                                </label>
                                <Input
                                    type="text"
                                    placeholder="Enter room ID..."
                                    value={roomId}
                                    onChange={(e) => setRoomId(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && joinRoom()}
                                    className="w-full"
                                />
                            </div>
                            <Button
                                onClick={joinRoom}
                                disabled={isJoining || !roomId.trim()}
                                variant="outline"
                                className="w-full border-purple-200 hover:bg-purple-50"
                            >
                                {isJoining ? (
                                    <div className="flex items-center space-x-2">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                                        <span>Joining...</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center space-x-2">
                                        <ArrowRight className="h-4 w-4" />
                                        <span>Join Room</span>
                                    </div>
                                )}
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                {/* Active Rooms */}
                {activeRooms.length > 0 && (
                    <div className="max-w-6xl mx-auto">
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Active Rooms</h2>
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {activeRooms.map((room) => (
                                <Card key={room.id} className="glass-card backdrop-blur-sm border-white/20 shadow-lg hover:shadow-xl transition-shadow">
                                    <CardHeader className="pb-3">
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="text-lg truncate">{room.name}</CardTitle>
                                            {room.isPublic ? (
                                                <Globe className="h-4 w-4 text-green-500" />
                                            ) : (
                                                <Shield className="h-4 w-4 text-gray-500" />
                                            )}
                                        </div>
                                        <CardDescription className="flex items-center space-x-4 text-sm">
                                            <span className="flex items-center space-x-1">
                                                <Users className="h-3 w-3" />
                                                <span>{room.participantCount}/{room.maxParticipants}</span>
                                            </span>
                                            <span className="flex items-center space-x-1">
                                                <Clock className="h-3 w-3" />
                                                <span>{new Date(room.createdAt).toLocaleTimeString()}</span>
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
                            <p className="text-gray-600">Crystal clear video quality with up to 12 participants</p>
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
    );
};

export default GroupLobbyPage;
