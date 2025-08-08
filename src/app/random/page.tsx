"use client";

import React, { useEffect, useCallback, useState } from "react";
import ReactPlayer from "react-player";
import peer from "@/service/peer";
import { useSocket } from "@/context/SocketProvider";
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
    MessageCircle
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useRouter } from "next/navigation";
import { ConnectionPopup } from "@/components/ui/connection-popup";
import { ChatBox } from "@/components/ui/chat-box";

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

const RandomChatPage = () => {
    const socket = useSocket();
    const router = useRouter();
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

    const startRandomChat = useCallback(async () => {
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
        } catch (error) {
            console.error("Error accessing media devices:", error);
            setIsSearching(false);
        }
    }, [socket]);

    const handleMatchFound = useCallback(async ({ partnerId }: MatchFoundData) => {
        console.log("Match found with:", partnerId);
        setRemoteSocketId(partnerId);
        setIsSearching(false);
        setIsConnected(true);
        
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
    }, [myStream, socket]);

    const handleIncomingCall = useCallback(
        async ({ from, offer }: CallData) => {
            console.log(`Incoming Call from random partner`, from, offer);
            
            // Ensure we have a fresh peer connection
            if (!peer.peer) {
                peer.resetConnection();
            }
            
            if (myStream && peer.peer) {
                const tracks = myStream.getTracks();
                
                // Add tracks to the peer connection
                tracks.forEach(track => {
                    peer.peer?.addTrack(track, myStream);
                });
            }
            
            try {
                const ans = await peer.getAnswer(offer);
                if (ans) {
                    console.log("Sending answer to:", from);
                    socket.emit("answer", { to: from, ans });
                    setCallStarted(true);
                }
            } catch (error) {
                console.error("Error creating answer:", error);
            }
        },
        [myStream, socket]
    );

    const handleCallAccepted = useCallback(
        ({ from, ans }: CallAcceptedData) => {
            peer.setLocalDescription(ans);
            console.log("Random chat call accepted!");
        },
        []
    );

    const handleNegoNeeded = useCallback(async () => {
        try {
            if (peer.peer?.signalingState !== 'stable') {
                console.log('Signaling state not stable, skipping negotiation');
                return;
            }
            const offer = await peer.getOffer();
            if (remoteSocketId && offer) {
                socket.emit("peer-nego-needed", { offer, to: remoteSocketId });
            }
        } catch (err) {
            console.error('Error during negotiation:', err);
        }
    }, [remoteSocketId, socket]);

    const handleNegoNeedIncoming = useCallback(
        async ({ from, offer }: NegoData) => {
            try {
                if (peer.peer?.signalingState !== 'stable') {
                    console.log('Waiting for signaling state to stabilize');
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                const ans = await peer.getAnswer(offer);
                if (ans) {
                    socket.emit("peer-nego-done", { to: from, ans });
                }
            } catch (err) {
                console.error('Error handling incoming negotiation:', err);
            }
        },
        [socket]
    );

    const handleNegoNeedFinal = useCallback(async ({ ans }: NegoFinalData) => {
        await peer.setLocalDescription(ans);
    }, []);

    const handleChatEnd = useCallback(() => {
        console.log("Chat ended by partner");
        endCurrentChat();
    }, []);

    const endCurrentChat = useCallback(() => {
        // Cleanup streams
        if (myStream) {
            myStream.getTracks().forEach(track => track.stop());
            setMyStream(undefined);
        }
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
            setRemoteStream(undefined);
        }
        
        // Reset peer connection
        peer.resetConnection();
        
        // Reset state
        setRemoteSocketId(null);
        setIsConnected(false);
        setIsSearching(false);
        setCallStarted(false);
        
        // Notify server
        socket.emit("end-chat");
    }, [myStream, remoteStream, socket]);

    const skipToNext = useCallback(() => {
        endCurrentChat();
        // Start searching for a new partner after a short delay
        setTimeout(() => {
            startRandomChat();
        }, 1000);
    }, [endCurrentChat, startRandomChat]);

    const toggleAudio = useCallback(() => {
        if (myStream) {
            const audioTrack = myStream.getAudioTracks()[0];
            audioTrack.enabled = !audioTrack.enabled;
            setIsAudioEnabled(audioTrack.enabled);
        }
    }, [myStream]);

    const toggleVideo = useCallback(() => {
        if (myStream) {
            const videoTrack = myStream.getVideoTracks()[0];
            videoTrack.enabled = !videoTrack.enabled;
            setIsVideoEnabled(videoTrack.enabled);
        }
    }, [myStream]);

    // Set up peer connection event listeners
    useEffect(() => {
        if (!peer.peer) return;
        
        const handleTrack = (ev: RTCTrackEvent) => {
            const remoteStream = ev.streams;
            console.log("GOT TRACKS!!");
            setRemoteStream(remoteStream[0]);
        };
        
        const handleNegotiationNeeded = () => {
            handleNegoNeeded();
        };
        
        peer.peer.addEventListener("track", handleTrack);
        peer.peer.addEventListener("negotiationneeded", handleNegotiationNeeded);
        
        return () => {
            if (peer.peer) {
                peer.peer.removeEventListener("track", handleTrack);
                peer.peer.removeEventListener("negotiationneeded", handleNegotiationNeeded);
            }
        };
    }, [handleNegoNeeded]);

    // Handle reporting a user
    const reportUser = useCallback(() => {
        if (!remoteSocketId) return;
        
        socket.emit("report-user", { userId: remoteSocketId });
    }, [socket, remoteSocketId]);
    
    // Set up socket event listeners
    useEffect(() => {
        socket.on("match-found", handleMatchFound);
        socket.on("offer", handleIncomingCall);
        socket.on("answer", handleCallAccepted);
        socket.on("peer-nego-needed", handleNegoNeedIncoming);
        socket.on("peer-nego-final", handleNegoNeedFinal);
        socket.on("end-chat", handleChatEnd);
        socket.on("report-processed", (data) => {
            setReportStatus(data);
            
            // Clear the status message after 5 seconds
            setTimeout(() => {
                setReportStatus(null);
            }, 5000);
        });
        socket.on("banned", (data) => {
            setBanStatus(data);
            endCurrentChat();
        });

        return () => {
            socket.off("match-found", handleMatchFound);
            socket.off("offer", handleIncomingCall);
            socket.off("answer", handleCallAccepted);
            socket.off("peer-nego-needed", handleNegoNeedIncoming);
            socket.off("peer-nego-final", handleNegoNeedFinal);
            socket.off("end-chat", handleChatEnd);
            socket.off("report-processed");
            socket.off("banned");
        };
    }, [
        socket,
        handleMatchFound,
        handleIncomingCall,
        handleCallAccepted,
        handleNegoNeedIncoming,
        handleNegoNeedFinal,
        handleChatEnd,
    ]);

    // Cleanup on component unmount
    useEffect(() => {
        return () => {
            endCurrentChat();
        };
    }, []);

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 text-white relative overflow-hidden">
            {/* Animated gradient background */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-pink-500/20 animate-gradient-slow"></div>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-400/10 via-purple-400/10 to-transparent"></div>
            </div>
            
            {/* Ban notification */}
            {banStatus && (
                <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/70 backdrop-blur-sm">
                    <div className="glass-card rounded-2xl p-8 backdrop-blur-md max-w-md w-full text-center">
                        <div className="h-16 w-16 rounded-full bg-red-500/30 flex items-center justify-center mx-auto mb-6">
                            <AlertTriangle className="h-8 w-8 text-red-500" />
                        </div>
                        <h2 className="text-2xl font-semibold mb-3 text-red-500">
                            {banStatus.permanent ? 'Permanently Banned' : 'Temporarily Banned'}
                        </h2>
                        <p className="text-white mb-6">{banStatus.message}</p>
                        {!banStatus.permanent && banStatus.remainingTime && (
                            <p className="text-gray-300 mb-6">You can try again in {banStatus.remainingTime} minutes.</p>
                        )}
                        <Button 
                            onClick={() => router.push('/')}
                            className="bg-white/20 hover:bg-white/30 transition-all duration-300"
                        >
                            Return to Home
                        </Button>
                    </div>
                </div>
            )}
            
            {/* Report status notification */}
            {reportStatus && (
                <div className={`fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${reportStatus.success ? 'bg-green-500/80' : 'bg-red-500/80'} backdrop-blur-sm`}>
                    <p className="text-white">{reportStatus.message}</p>
                </div>
            )}

            {/* Search popup */}
            <ConnectionPopup 
                isVisible={isSearching} 
                message="Searching for a partner..." 
                subMessage="Please wait while we find someone for you to chat with" 
                onCancel={endCurrentChat}
            />

            {!isSearching && !isConnected && (
                <div className="flex flex-col mr-2 ml-2 items-center justify-center mt-20">
                    <div className="glass-card rounded-2xl p-8 backdrop-blur-md max-w-md w-full text-center">
                        <div className="h-16 w-16 rounded-full bg-gradient-primary flex items-center justify-center shadow-lg mx-auto mb-6">
                            <Users className="h-8 w-8 text-white" />
                        </div>
                        <h2 className="text-2xl font-semibold mb-3">Start Random Video Chat</h2>
                        <p className="text-muted-foreground mb-8">Connect with someone new from anywhere in the world</p>
                        <Button 
                            onClick={startRandomChat}
                            className="bg-gradient-primary hover:shadow-lg transition-all duration-300 py-6 px-8 rounded-xl floating-button w-full"
                        >
                            <Users className="mr-2 h-5 w-5" />
                            Find Random Partner
                        </Button>
                    </div>
                </div>
            )}

            {/* Main content area with videos and chat */}
            {(myStream || isConnected) && (
                <div className="container mx-auto ">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-1 mt-2">
                        {/* Your Video */}
                        {myStream && (
                            <div className="glass-card backdrop-blur-md rounded-2xl border-white/30 shadow-xl overflow-hidden">
                                <div className="bg-gradient-to-r from-primary/10 to-secondary/10 pl-4 pr-2 pt-3 pb-3 backdrop-blur-md">
                                    <div className="text-lg flex items-center">
                                        <VideoIcon className="h-4 w-4 mr-2 text-primary" />
                                        Your Video
                                    </div>
                                </div>
                                <CardContent className="p-2">
                                    <div className="relative rounded-lg overflow-hidden bg-black/80">
                                        <ReactPlayer
                                            playing
                                            muted
                                            height="100%"
                                            width="100%"
                                            url={myStream}
                                        />
                                        <div className="absolute bottom-2 left-2 bg-black/50 backdrop-blur-sm text-white text-xs py-1 px-2 rounded-md">
                                            You
                                        </div>
                                    </div>
                                </CardContent>
                            </div>
                        )}

                        {/* Partner's Video */}
                        {remoteStream && (
                            <div className="glass-card backdrop-blur-md rounded-2xl border-white/30 shadow-xl overflow-hidden">
                                <div className="bg-gradient-to-r from-secondary/10 to-primary/10 pl-4 pr-2 pt-3 pb-3 backdrop-blur-md">
                                    <div className="text-lg flex items-center">
                                        <Users className="h-4 w-4 mr-2 text-secondary" />
                                        Partner's Video
                                    </div>
                                </div>
                                <CardContent className="p-2">
                                    <div className="relative rounded-lg overflow-hidden bg-black/80">
                                        <ReactPlayer
                                            playing
                                            height="100%"
                                            width="100%"
                                            url={remoteStream}
                                            className="aspect-video"
                                        />
                                        <div className="absolute bottom-2 left-2 bg-black/50 backdrop-blur-sm text-white text-xs py-1 px-2 rounded-md">
                                            Partner
                                        </div>
                                    </div>
                                </CardContent>
                            </div>
                        )}

                        {/* Chat Panel */}
                        {isConnected && socket && (
                            
                                <div className="hidden md:block ">
                                    <ChatBox 
                                        socket={socket} 
                                        roomId="random-chat" 
                                        userId={socket.id || ''} 
                                        remoteSocketId={remoteSocketId}
                                    />
                                </div>
                            
                        )}
                    </div>
                </div>
            )}

            {/* Control buttons */}
            {(myStream || isConnected) && (
                <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2">
                    <div className="bg-white/30 backdrop-blur-sm rounded-full shadow-lg p-4 flex items-center space-x-4">
                        {myStream && (
                            <>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={toggleAudio}
                                    className={!isAudioEnabled ? "bg-red-100/20" : "bg-white/20"}
                                >
                                    {isAudioEnabled ? (
                                        <Mic className="h-4 w-4 text-white" />
                                    ) : (
                                        <MicOff className="h-4 w-4 text-red-500" />
                                    )}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={toggleVideo}
                                    className={!isVideoEnabled ? "bg-red-100/20" : "bg-white/20"}
                                >
                                    {isVideoEnabled ? (
                                        <VideoIcon className="h-4 w-4 text-white" />
                                    ) : (
                                        <VideoOff className="h-4 w-4 text-red-500" />
                                    )}
                                </Button>
                            </>
                        )}

                        {isConnected && (
                            <Button
                                onClick={skipToNext}
                                className="bg-yellow-500 hover:bg-yellow-600"
                            >
                                <SkipForward className="mr-2 h-4 w-4" />
                                Next
                            </Button>
                        )}

                        {/* Report button */}
                        {isConnected && remoteSocketId && (
                            <Button
                                variant="outline"
                                onClick={reportUser}
                                className="bg-yellow-500/80 hover:bg-yellow-600"
                                title="Report inappropriate behavior"
                            >
                                <Flag className="mr-2 h-4 w-4" />
                                Report
                            </Button>
                        )}
                        
                        {(myStream || isConnected) && (
                            <Button
                                variant="destructive"
                                onClick={endCurrentChat}
                                className="bg-red-500/80 hover:bg-red-600"
                            >
                                <PhoneOff className="mr-2 h-4 w-4" />
                                End Chat
                            </Button>
                        )}
                        {myStream && ( 
                                                <Button
                                                    variant="secondary"
                                                    size="icon"
                                                    className=" md:hidden rounded-full shadow-lg bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-xl transition-all duration-300"
                                                    onClick={() => setIsChatOpen(!isChatOpen)}
                                                >
                                                    <MessageCircle className="h-5 w-5 text-white" />
                                                </Button>
                                            )}
                    </div>
                </div>
            )}


            {/* Mobile Chat Button and Popup */}
                                {/* Mobile Chat Button */}
                                {isConnected && myStream && socket && (
                                    <div className="fixed bottom-24 right-4 z-50 md:hidden">
                                        <Button
                                            variant="secondary"
                                            size="icon"
                                            className="rounded-full shadow-lg bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-xl transition-all duration-300 relative"
                                            onClick={() => setIsChatOpen(!isChatOpen)}
                                        >
                                            <MessageCircle className="h-5 w-5 text-white" />
                                            {/* Notification Badge */}
                                            <span id="chat-notification-badge" className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 items-center justify-center" style={{display: 'none'}}></span>
                                        </Button>
                                    </div>
                                )}

                                {/* Mobile Chat Popup */}
                                {myStream && socket && isChatOpen && (
                                    <div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-end sm:items-center justify-center md:hidden">
                                        <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col w-full sm:w-[400px] max-h-[80vh] transform transition-all duration-300 ease-in-out">
                                            <div className="p-4 border-b flex justify-between items-center bg-gradient-to-r from-indigo-500 to-purple-600 rounded-t-2xl">
                                                <h3 className="font-semibold text-white">Chat</h3>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-white hover:bg-white/20"
                                                    onClick={() => setIsChatOpen(false)}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                                </Button>
                                            </div>
                                            <div className="flex-1 overflow-hidden">
                                                <ChatBox 
                                                    socket={socket} 
                                                    roomId="random-chat" 
                                                    userId={socket.id || ''} 
                                                    remoteSocketId={remoteSocketId}
                                                />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}  
        
    

export default RandomChatPage;