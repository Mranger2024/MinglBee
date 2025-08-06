"use client";

import React, { useEffect, useCallback, useState } from "react";
import ReactPlayer from "react-player";
import peer from "@/service/peer";
import { useSocket } from "@/context/SocketProvider";
import { useSubscription } from "@/context/SubscriptionProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Video,
    Phone,
    PhoneOff,
    Mic,
    MicOff,
    Video as VideoIcon,
    VideoOff,
    SkipForward,
    Users,
    MessageSquare,
    Flag,
    AlertTriangle,
    MessageCircle,
    Crown
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useRouter } from "next/navigation";
import { ConnectionPopup } from "@/components/ui/connection-popup";
import { ChatBox } from "@/components/ui/chat-box";
import { AdModal, AdBanner } from "@/components/ui/ad-modal";

// Add global styles for glassmorphism and gradient effects
import "@/app/globals.css";

interface MatchFoundData {
    partnerId: string;
}

interface CallData {
    from: string;
    offer: RTCSessionDescriptionInit;
}

interface CallAcceptedData {
    from: string;
    ans: RTCSessionDescriptionInit;
}

interface NegoData {
    from: string;
    offer: RTCSessionDescriptionInit;
}

interface NegoFinalData {
    ans: RTCSessionDescriptionInit;
}

const EnhancedRandomChatPage = () => {
    const socket = useSocket();
    const router = useRouter();
    const { 
        hasFeatureAccess, 
        shouldShowAd, 
        incrementAdCounter, 
        setShowUpgradeModal,
        subscriptionStatus 
    } = useSubscription();

    const [isChatOpen, setIsChatOpen] = useState(false);
    const [remoteSocketId, setRemoteSocketId] = useState<string | null>(null);
    const [myStream, setMyStream] = useState<MediaStream>();
    const [remoteStream, setRemoteStream] = useState<MediaStream>();
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isSearching, setIsSearching] = useState(false);
    const [isConnected, setIsConnected] = useState(false);
    const [callStarted, setCallStarted] = useState(false);
    const [reportStatus, setReportStatus] = useState<{ success?: boolean; message?: string } | null>(null);
    const [banStatus, setBanStatus] = useState<{ permanent?: boolean; remainingTime?: number; message?: string } | null>(null);
    
    // Ad-related state
    const [showAdModal, setShowAdModal] = useState(false);
    const [showAdBanner, setShowAdBanner] = useState(false);

    const startRandomChat = useCallback(async () => {
        // Check if should show ad before starting chat
        if (shouldShowAd()) {
            setShowAdModal(true);
            return;
        }

        setIsSearching(true);
        try {
            // Reset peer connection for fresh start
            peer.resetConnection();
            
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
            });
            setMyStream(stream);
            socket.emit("join-random");
            
            // Increment ad counter for free users
            if (!hasFeatureAccess('ad_free')) {
                incrementAdCounter();
            }
        } catch (error) {
            console.error("Error accessing media devices:", error);
            setIsSearching(false);
        }
    }, [socket, shouldShowAd, hasFeatureAccess, incrementAdCounter]);

    const handleMatchFound = useCallback(async ({ partnerId }: MatchFoundData) => {
        console.log("Match found with:", partnerId);
        setRemoteSocketId(partnerId);
        setIsSearching(false);
        setIsConnected(true);
        
        // Show ad banner for free users occasionally
        if (!hasFeatureAccess('ad_free') && Math.random() < 0.3) {
            setShowAdBanner(true);
            setTimeout(() => setShowAdBanner(false), 10000); // Hide after 10 seconds
        }
        
        // Ensure we have a fresh peer connection
        if (!peer.peer) {
            peer.resetConnection();
        }
        
        // Add tracks to peer connection
        if (myStream && peer.peer) {
            const tracks = myStream.getTracks();
            
            // Add tracks to the peer connection
            tracks.forEach(track => {
                peer.peer?.addTrack(track, myStream);
            });
        }
        
        // Start the call automatically
        setTimeout(async () => {
            try {
                const offer = await peer.getOffer();
                if (offer) {
                    console.log("Sending offer to:", partnerId);
                    socket.emit("offer", { to: partnerId, offer });
                    setCallStarted(true);
                }
            } catch (error) {
                console.error("Error creating offer:", error);
            }
        }, 1000);
    }, [myStream, socket, hasFeatureAccess]);

    const handleSkip = useCallback(() => {
        if (remoteSocketId) {
            socket.emit("skip-chat");
            // Reset states
            setRemoteSocketId(null);
            setIsConnected(false);
            setCallStarted(false);
            setRemoteStream(undefined);
            
            // Start new chat
            startRandomChat();
        }
    }, [remoteSocketId, socket, startRandomChat]);

    const handleAdModalClose = useCallback(() => {
        setShowAdModal(false);
        // Continue with starting chat
        setIsSearching(true);
        startRandomChatWithoutAdCheck();
    }, []);

    const startRandomChatWithoutAdCheck = useCallback(async () => {
        try {
            peer.resetConnection();
            
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
            });
            setMyStream(stream);
            socket.emit("join-random");
            
            // Increment ad counter
            if (!hasFeatureAccess('ad_free')) {
                incrementAdCounter();
            }
        } catch (error) {
            console.error("Error accessing media devices:", error);
            setIsSearching(false);
        }
    }, [socket, hasFeatureAccess, incrementAdCounter]);

    // Rest of the component logic would be similar to the original random chat page
    // but with subscription checks and ad integration

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-950 dark:to-purple-950 relative">
            {/* Ad Banner */}
            {showAdBanner && (
                <AdBanner
                    onUpgrade={() => setShowUpgradeModal(true)}
                    onClose={() => setShowAdBanner(false)}
                />
            )}

            {/* Subscription Status Indicator */}
            {subscriptionStatus.isActive && (
                <div className="absolute top-4 right-4 z-10">
                    <Badge className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white">
                        <Crown className="h-3 w-3 mr-1" />
                        Premium
                    </Badge>
                </div>
            )}

            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent mb-4">
                        Random Video Chat
                    </h1>
                    <p className="text-muted-foreground text-lg">
                        Connect with random people from around the world
                    </p>
                    {!hasFeatureAccess('ad_free') && (
                        <p className="text-sm text-orange-600 mt-2">
                            Free users see ads every 3 matches • 
                            <button 
                                onClick={() => setShowUpgradeModal(true)}
                                className="text-blue-600 hover:underline ml-1"
                            >
                                Upgrade to remove ads
                            </button>
                        </p>
                    )}
                </div>

                {/* Main Content */}
                <div className="grid lg:grid-cols-3 gap-6">
                    {/* Video Section */}
                    <div className="lg:col-span-2">
                        <Card className="glass-card backdrop-blur-md border-0 shadow-xl">
                            <CardContent className="p-6">
                                {!myStream && !isSearching && (
                                    <div className="text-center py-12">
                                        <div className="h-20 w-20 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center shadow-lg mx-auto mb-6">
                                            <Video className="h-10 w-10 text-white" />
                                        </div>
                                        <h2 className="text-2xl font-semibold mb-4">Start Random Chat</h2>
                                        <p className="text-muted-foreground mb-8">
                                            Click below to connect with a random person
                                        </p>
                                        <Button 
                                            onClick={startRandomChat}
                                            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:shadow-lg transition-all duration-300 py-6 px-8 rounded-xl"
                                            size="lg"
                                        >
                                            <Video className="mr-2 h-5 w-5" />
                                            Start Video Chat
                                        </Button>
                                    </div>
                                )}

                                {isSearching && (
                                    <div className="text-center py-12">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                                        <h3 className="text-xl font-semibold mb-2">Finding someone for you...</h3>
                                        <p className="text-muted-foreground">Please wait while we connect you</p>
                                    </div>
                                )}

                                {/* Video Players */}
                                {myStream && (
                                    <div className="space-y-4">
                                        {/* Remote Video */}
                                        {remoteStream && (
                                            <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
                                                <ReactPlayer
                                                    playing
                                                    muted={false}
                                                    height="100%"
                                                    width="100%"
                                                    url={remoteStream}
                                                />
                                                <Badge className="absolute top-2 left-2 bg-green-500">
                                                    Connected
                                                </Badge>
                                            </div>
                                        )}

                                        {/* Local Video */}
                                        <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
                                            <ReactPlayer
                                                playing
                                                muted
                                                height="100%"
                                                width="100%"
                                                url={myStream}
                                            />
                                            <Badge className="absolute top-2 left-2 bg-blue-500">
                                                You
                                            </Badge>
                                        </div>

                                        {/* Controls */}
                                        <div className="flex justify-center gap-4 pt-4">
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => setIsAudioEnabled(!isAudioEnabled)}
                                                className="rounded-full"
                                            >
                                                {isAudioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                                            </Button>

                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => setIsVideoEnabled(!isVideoEnabled)}
                                                className="rounded-full"
                                            >
                                                {isVideoEnabled ? <VideoIcon className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                                            </Button>

                                            {isConnected && (
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    onClick={handleSkip}
                                                    className="rounded-full"
                                                >
                                                    <SkipForward className="h-4 w-4" />
                                                </Button>
                                            )}

                                            <Button
                                                variant="destructive"
                                                size="icon"
                                                onClick={() => router.push('/')}
                                                className="rounded-full"
                                            >
                                                <PhoneOff className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Chat Section */}
                    <div className="lg:col-span-1">
                        {myStream && socket && (
                            <Card className="glass-card backdrop-blur-md border-0 shadow-xl h-[600px]">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <MessageCircle className="h-5 w-5" />
                                        Chat
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="flex-1 overflow-hidden p-0">
                                    <ChatBox 
                                        socket={socket} 
                                        roomId="random-chat" 
                                        userId={socket.id || ''} 
                                        remoteSocketId={remoteSocketId}
                                    />
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            {/* Ad Modal */}
            <AdModal
                isOpen={showAdModal}
                onClose={handleAdModalClose}
                onUpgrade={() => {
                    setShowAdModal(false);
                    setShowUpgradeModal(true);
                }}
            />
        </div>
    );
};

export default EnhancedRandomChatPage;
