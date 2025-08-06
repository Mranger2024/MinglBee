// app/room/[roomId]/page.tsx
"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import peer from "@/service/peer";
import { useSocket } from "@/context/SocketProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ReactPlayer from "react-player";
import { useRouter } from "next/navigation";
import {
    Video,
    Phone,
    PhoneOff,
    Mic,
    MicOff,
    Video as VideoIcon,
    VideoOff,
    Users,
    Monitor,
    MonitorCheck,
    Share2,
    Copy,
    LogOut
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConnectionPopup } from "@/components/ui/connection-popup";
import { ChatBox } from "@/components/ui/chat-box";

// Add global styles for glassmorphism and gradient effects
import "@/app/globals.css";

interface UserJoinedData {
    email: string;
    id: string;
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

interface RoomUser {
    id: string;
    email: string;
}

const RoomPage = () => {
    const socket = useSocket();
    const router = useRouter();
    const roomId = typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '';
    const [remoteSocketId, setRemoteSocketId] = useState<string | null>(null);
    const [myStream, setMyStream] = useState<MediaStream>();
    const [remoteStream, setRemoteStream] = useState<MediaStream>();
    const [remoteStreams, setRemoteStreams] = useState<MediaStream[]>([]);
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isCallInitiator, setIsCallInitiator] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [roomUsers, setRoomUsers] = useState<RoomUser[]>([]);
    const [isConnecting, setIsConnecting] = useState(false);

    const handleUserJoined = useCallback(({ email, id }: UserJoinedData) => {
        console.log(`Email ${email} joined room`);
        setRemoteSocketId(id);
    }, []);

    const handleCallUser = useCallback(async () => {
        setIsConnecting(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
            });
            setMyStream(stream);
            if (stream && peer.peer) {
                const senders = peer.peer.getSenders();
                const tracks = stream.getTracks();
                
                // Remove any existing tracks
                senders.forEach(sender => {
                    peer.peer?.removeTrack(sender);
                });
                
                // Add new tracks
                tracks.forEach(track => {
                    peer.peer?.addTrack(track, stream);
                });
            }
            const offer = await peer.getOffer();
            if (remoteSocketId && offer) {
                socket.emit("start-call", { to: remoteSocketId, offer });
                setIsCallInitiator(true);
            }
        } catch (error) {
            console.error("Error accessing media devices:", error);
        } finally {
            setIsConnecting(false);
        }
    }, [remoteSocketId, socket]);

    const handleIncommingCall = useCallback(
        async ({ from, offer }: CallData) => {
            setRemoteSocketId(from);
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: true,
                    video: true,
                });
                setMyStream(stream);
                if (stream && peer.peer) {
                    const senders = peer.peer.getSenders();
                    const tracks = stream.getTracks();
                    
                    // Remove any existing tracks
                    senders.forEach(sender => {
                        peer.peer?.removeTrack(sender);
                    });
                    
                    // Add new tracks
                    tracks.forEach(track => {
                        peer.peer?.addTrack(track, stream);
                    });
                }
                console.log(`Incoming Call`, from, offer);
                const ans = await peer.getAnswer(offer);
                if (ans) {
                    socket.emit("answer", { to: from, ans });
                    setIsCallInitiator(false);
                }
            } catch (error) {
                console.error("Error handling incoming call:", error);
            }
        },
        [socket, peer]
    );

    const sendStreams = useCallback(() => {
        if (!myStream || !peer.peer) return;
        const senders = peer.peer.getSenders();
        const tracks = myStream.getTracks();
        
        // Remove any existing tracks
        senders.forEach(sender => {
            peer.peer?.removeTrack(sender);
        });
        
        // Add new tracks
        tracks.forEach(track => {
            peer.peer?.addTrack(track, myStream);
        });
    }, [myStream]);

    const handleCallAccepted = useCallback(
        ({ from, ans }: CallAcceptedData) => {
            peer.setLocalDescription(ans);
            console.log("Call Accepted!");
        },
        []
    );

    const handleNegoNeeded = useCallback(async () => {
        try {
            const offer = await peer.getOffer();
            if (remoteSocketId && offer) {
                // Ensure we're not in the middle of setting a remote description
                if (peer.peer?.signalingState !== 'stable') {
                    console.log('Signaling state not stable, skipping negotiation');
                    return;
                }
                socket.emit("peer-nego-needed", { offer, to: remoteSocketId });
            }
        } catch (err) {
            console.error('Error during negotiation:', err);
        }
    }, [remoteSocketId, socket]);

    useEffect(() => {
        if (!peer.peer) return;
        peer.peer.addEventListener("negotiationneeded", handleNegoNeeded);
        return () => {
            if (!peer.peer) return;
            peer.peer.removeEventListener("negotiationneeded", handleNegoNeeded);
        };
    }, [handleNegoNeeded]);

    const handleNegoNeedIncomming = useCallback(
        async ({ from, offer }: NegoData) => {
            try {
                // Wait for any pending operations to complete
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
    
    // Set up track event listener for remote stream
    useEffect(() => {
        if (!peer.peer) return;
        
        const handleTrack = (ev: RTCTrackEvent) => {
            console.log("GOT TRACKS!!", ev.streams);
            if (ev.streams && ev.streams[0]) {
                setRemoteStream(ev.streams[0]);
            }
        };
        
        peer.peer.addEventListener("track", handleTrack);
        
        return () => {
            if (peer.peer) {
                peer.peer.removeEventListener("track", handleTrack);
            }
        };
    }, [peer.peer]);

    useEffect(() => {
        socket.on("user-joined", handleUserJoined);
        socket.on("offer", handleIncommingCall);
        socket.on("answer", handleCallAccepted);
        socket.on("peer-nego-needed", handleNegoNeedIncomming);
        socket.on("peer-nego-final", handleNegoNeedFinal);

        return () => {
            socket.off("user-joined", handleUserJoined);
            socket.off("offer", handleIncommingCall);
            socket.off("answer", handleCallAccepted);
            socket.off("peer-nego-needed", handleNegoNeedIncomming);
            socket.off("peer-nego-final", handleNegoNeedFinal);
        };
    }, [
        socket,
        handleUserJoined,
        handleIncommingCall,
        handleCallAccepted,
        handleNegoNeedIncomming,
        handleNegoNeedFinal,
    ]);
    
    // Join room on component mount
    useEffect(() => {
        // Get roomId from URL
        const roomId = window.location.pathname.split('/').pop();
        const email = localStorage.getItem('email') || 'user@example.com';
        
        if (roomId) {
            // Join the room
            socket.emit("join-room", { email, room: roomId });
            
            // Request list of users in the room
            socket.emit("get-users-in-room", { room: roomId });
            
            // Define interface for room user
            interface RoomUser {
                id: string;
                email: string;
            }
            
            // Listen for users-in-room event
            socket.on("users-in-room", ({ users }: { users: RoomUser[] }) => {
                console.log("Users in room:", users);
                // If there are other users in the room, set the first one as remote
                if (users && users.length > 0) {
                    // Find users that aren't the current socket
                    const otherUsers = users.filter((user: RoomUser) => user.id !== socket.id);
                    if (otherUsers.length > 0) {
                        setRemoteSocketId(otherUsers[0].id);
                    }
                }
            });
            
            return () => {
                socket.off("users-in-room");
            };
        }
    }, [socket]);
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
    
    const toggleScreenShare = useCallback(async () => {
        if (isScreenSharing) {
            // Stop screen sharing and revert to camera
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
            });
            setMyStream(stream);
            setIsScreenSharing(false);
            
            // Update tracks in peer connection
            if (stream && peer.peer) {
                const senders = peer.peer.getSenders();
                const tracks = stream.getTracks();
                
                // Remove any existing tracks
                senders.forEach(sender => {
                    peer.peer?.removeTrack(sender);
                });
                
                // Add new tracks
                tracks.forEach(track => {
                    peer.peer?.addTrack(track, stream);
                });
            }
        } else {
            try {
                // Start screen sharing
                const stream = await navigator.mediaDevices.getDisplayMedia({
                    video: true,
                    audio: true,
                });
                
                // Handle when user stops sharing via browser UI
                stream.getVideoTracks()[0].onended = async () => {
                    const cameraStream = await navigator.mediaDevices.getUserMedia({
                        audio: true,
                        video: true,
                    });
                    setMyStream(cameraStream);
                    setIsScreenSharing(false);
                    
                    // Update tracks in peer connection
                    if (cameraStream && peer.peer) {
                        const senders = peer.peer.getSenders();
                        const tracks = cameraStream.getTracks();
                        
                        // Remove any existing tracks
                        senders.forEach(sender => {
                            peer.peer?.removeTrack(sender);
                        });
                        
                        // Add new tracks
                        tracks.forEach(track => {
                            peer.peer?.addTrack(track, cameraStream);
                        });
                    }
                };
                
                setMyStream(stream);
                setIsScreenSharing(true);
                
                // Update tracks in peer connection
                if (stream && peer.peer) {
                    const senders = peer.peer.getSenders();
                    const tracks = stream.getTracks();
                    
                    // Remove any existing tracks
                    senders.forEach(sender => {
                        peer.peer?.removeTrack(sender);
                    });
                    
                    // Add new tracks
                    tracks.forEach(track => {
                        peer.peer?.addTrack(track, stream);
                    });
                }
            } catch (err) {
                console.error('Error sharing screen:', err);
            }
        }
    }, [isScreenSharing, myStream]);
    
    const handleJoinRoom = useCallback(async () => {
        setIsConnecting(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
            });
            setMyStream(stream);
        } catch (error) {
            console.error("Error accessing media devices:", error);
        } finally {
            setIsConnecting(false);
        }
    }, []);
    
    const handleLeaveRoom = useCallback(() => {
        // Cleanup streams
        if (myStream) {
            myStream.getTracks().forEach(track => track.stop());
            setMyStream(undefined);
        }
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
            setRemoteStream(undefined);
        }
        // Cleanup peer connection
        if (peer.peer) {
            peer.peer.close();
        }
        peer.resetConnection();
        setRemoteSocketId(null);
        setIsCallInitiator(false);
        router.push('/');
    }, [myStream, remoteStream, router]);
    
    // Set up socket event listeners
    useEffect(() => {
        socket.on("user-joined", handleUserJoined);
        socket.on("start-call", handleIncommingCall);
        socket.on("answer", handleCallAccepted);
        socket.on("peer-nego-needed", handleNegoNeedIncomming);
        socket.on("peer-nego-final", handleNegoNeedFinal);
        
        return () => {
            socket.off("user-joined", handleUserJoined);
            socket.off("start-call", handleIncommingCall);
            socket.off("answer", handleCallAccepted);
            socket.off("peer-nego-needed", handleNegoNeedIncomming);
            socket.off("peer-nego-final", handleNegoNeedFinal);
        };
    }, [
        socket,
        handleUserJoined,
        handleIncommingCall,
        handleCallAccepted,
        handleNegoNeedIncomming,
        handleNegoNeedFinal,
    ]);
    
    // Cleanup on component unmount
    useEffect(() => {
        return () => {
            if (myStream) {
                myStream.getTracks().forEach(track => track.stop());
            }
            if (remoteStream) {
                remoteStream.getTracks().forEach(track => track.stop());
            }
            if (peer.peer) {
                peer.peer.close();
            }
        };
    }, [myStream, remoteStream]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 text-white relative overflow-hidden">
            {/* Animated gradient background */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-pink-500/20 animate-gradient-slow"></div>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-400/10 via-purple-400/10 to-transparent"></div>
            </div>
            
            {/* Connection popup */}
            <ConnectionPopup 
                isVisible={isConnecting}
                message="Establishing connection..."
                subMessage="Please wait while we set up your video conference"
            />
            
            <div className="container mx-auto px-4 py-8 relative z-10">
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold">Video Chat Room</h1>
                    <div className="flex items-center gap-2">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg mr-3">
                            <VideoIcon className="h-5 w-5 text-white" />
                        </div>
                        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Room: {roomId}</h1>
                    </div>
                    <Button 
                        variant="outline" 
                        onClick={() => router.push('/')}
                        className="flex items-center glass-effect backdrop-blur-sm hover:bg-white/30 transition-all duration-300"
                    >
                        Back to Home
                    </Button>
                </div>

                {remoteSocketId && (
                    <Alert className="bg-green-500/20 border-green-500/50 backdrop-blur-md mb-4">
                        <AlertDescription className="text-white">
                            Connected to {remoteSocketId}
                        </AlertDescription>
                    </Alert>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    {myStream && (
                        <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/20 backdrop-blur-sm shadow-xl">
                            <ReactPlayer
                                playing
                                muted
                                height="100%"
                                width="100%"
                                url={myStream}
                            />
                            <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-sm px-3 py-1 rounded-lg">
                                <p className="text-sm font-medium">You</p>
                            </div>
                        </div>
                    )}
                    
                    {remoteStream && (
                        <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/20 backdrop-blur-sm shadow-xl">
                            <ReactPlayer
                                playing
                                height="100%"
                                width="100%"
                                url={remoteStream}
                            />
                            <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-sm px-3 py-1 rounded-lg">
                                <p className="text-sm font-medium">Remote User</p>
                            </div>
                        </div>
                    )}
                </div>

                {(myStream) && (
                    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2">
                        <div className="bg-white/20 backdrop-blur-md rounded-full shadow-lg p-4 flex items-center space-x-4 border border-white/30">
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
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={toggleScreenShare}
                                className={isScreenSharing ? "bg-purple-100/20" : "bg-white/20"}
                            >
                                {isScreenSharing ? (
                                    <MonitorCheck className="h-4 w-4 text-purple-500" />
                                ) : (
                                    <Monitor className="h-4 w-4 text-white" />
                                )}
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleLeaveRoom}
                                className="bg-red-500/80 hover:bg-red-600"
                            >
                                <PhoneOff className="mr-2 h-4 w-4" />
                                End Call
                            </Button>
                        </div>
                    </div>
                )}
                
                {!myStream && (
                    <div className="flex flex-col items-center justify-center py-12">
                        <div className="glass-card rounded-2xl p-8 backdrop-blur-md max-w-md w-full text-center">
                            <div className="h-16 w-16 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg mx-auto mb-6">
                                <Video className="h-8 w-8 text-white" />
                            </div>
                            <h2 className="text-2xl font-semibold mb-3">Join Video Conference</h2>
                            <p className="text-white/70 mb-8">Click the button below to join the video conference</p>
                            <Button 
                                onClick={handleJoinRoom}
                                className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-lg transition-all duration-300 py-6 px-8 rounded-xl w-full"
                            >
                                <Video className="mr-2 h-5 w-5" />
                                Join Conference
                            </Button>
                        </div>
                    </div>
                )}
                
                {remoteSocketId && !myStream && (
                    <div className="flex justify-center gap-4 mt-4">
                        <Button
                            onClick={handleCallUser}
                            className="bg-green-500 hover:bg-green-600"
                        >
                            <Phone className="mr-2 h-4 w-4" />
                            Start Call
                        </Button>
                    </div>
                )}
           </div>
                
           
                {/* Chat Box Component */}
                {myStream && socket && (
                    <ChatBox 
                        socket={socket} 
                        roomId={roomId || ''} 
                        userId={socket.id || ''} 
                        remoteSocketId={remoteSocketId}
                    />
                )}
            
         </div>
        
    );
};

export default RoomPage;
