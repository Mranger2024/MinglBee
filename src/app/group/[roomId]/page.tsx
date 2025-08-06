"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { GroupChatBox } from '@/components/ui/group-chat-box';
import { useSocket } from '@/context/SocketProvider';
import ReactPlayer from 'react-player';
import {
    Mic,
    MicOff,
    Video,
    VideoOff,
    Monitor,
    MonitorOff,
    PhoneOff,
    MessageCircle,
    Users,
    Settings,
    MoreVertical,
    Copy,
    UserPlus,
    Volume2,
    VolumeX
} from "lucide-react";

// Types for group chat
type VideoLayout = 'grid' | 'spotlight' | 'sidebar';

interface Participant {
    id: string;
    name: string;
    avatar?: string;
    stream?: MediaStream;
    isAudioEnabled: boolean;
    isVideoEnabled: boolean;
    isScreenSharing: boolean;
    joinedAt: Date;
    userId: string;
    userName: string;
    isOnline: boolean;
}

interface GroupChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: Date;
    type: 'text' | 'system';
}

interface GroupChatBoxParticipant {
    id: string;
    name: string;
    avatar?: string;
    isOnline: boolean;
    joinedAt: Date;
}

const mapParticipantToGroupChatBoxParticipant = (participant: Participant): GroupChatBoxParticipant => {
    return {
        id: participant.id,
        name: participant.name,
        avatar: participant.avatar,
        isOnline: participant.isOnline,
        joinedAt: participant.joinedAt,
    };
};

const GroupChatPage = () => {
    const socket = useSocket();
    const router = useRouter();
    const params = useParams();
    const roomId = params?.roomId as string;

    // State management
    const [participants, setParticipants] = useState<Map<string, Participant>>(new Map());
    const [myStream, setMyStream] = useState<MediaStream>();
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [videoLayout, setVideoLayout] = useState<VideoLayout>('grid');
    const [roomInfo, setRoomInfo] = useState<{ name: string; participantCount: number }>({
        name: `Room ${roomId}`,
        participantCount: 0
    });
    const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
    const [error, setError] = useState<string | null>(null);

    // Refs
    const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
    const connectedPeers = useRef<Set<string>>(new Set());
    const localVideoRef = useRef<HTMLVideoElement>(null);

    // Initialize media stream
    const initializeMedia = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
            setMyStream(stream);
            
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }

            return stream;
        } catch (error) {
            console.error('Error accessing media devices:', error);
            setError('Failed to access camera/microphone. Please check permissions.');
            throw error;
        }
    }, []);

    // Join room
    const joinRoom = useCallback(async () => {
        if (!socket || !roomId) return;

        try {
            const stream = await initializeMedia();
            
            // Join the room
            socket.emit('join-group-room', { 
                roomId, 
                userName: `User ${socket.id?.slice(-4)}`,
                avatar: null
            });

            setConnectionStatus('connected');
        } catch (error) {
            console.error('Error joining room:', error);
            setError('Failed to join room. Please try again.');
        }
    }, [socket, roomId, initializeMedia]);

    // Create peer connection
    const createPeerConnection = useCallback((participantId: string) => {
        if (!myStream) return null;

        // Check if connection already exists
        const existingPc = peerConnections.current.get(participantId);
        if (existingPc && existingPc.connectionState !== 'closed') {
            console.log(`Reusing existing connection for ${participantId}`);
            return existingPc;
        }

        console.log(`Creating new peer connection for ${participantId}`);
        const pc = new RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' },
                { urls: 'stun:stun3.l.google.com:19302' },
                { urls: 'stun:stun4.l.google.com:19302' }
            ]
        });

        // Add local stream tracks
        myStream.getTracks().forEach(track => {
            pc.addTrack(track, myStream);
        });

        // Handle connection state changes
        pc.onconnectionstatechange = () => {
            console.log(`Connection state for ${participantId}: ${pc.connectionState}`);
            if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
                console.log(`Connection to ${participantId} ${pc.connectionState}, cleaning up`);
                peerConnections.current.delete(participantId);
                connectedPeers.current.delete(participantId);
            }
        };

        // Handle signaling state changes
        pc.onsignalingstatechange = () => {
            console.log(`Signaling state for ${participantId}: ${pc.signalingState}`);
        };

        // Handle remote stream
        pc.ontrack = (event) => {
            console.log(`Received track from ${participantId}`, event.streams);
            const [remoteStream] = event.streams;
            if (remoteStream) {
                setParticipants(prev => {
                    const updated = new Map(prev);
                    const participant = updated.get(participantId);
                    if (participant) {
                        updated.set(participantId, { ...participant, stream: remoteStream });
                    }
                    return updated;
                });
            }
        };

        // Handle ICE candidates
        pc.onicecandidate = (event) => {
            if (event.candidate && socket) {
                console.log(`Sending ICE candidate to ${participantId}`);
                socket.emit('ice-candidate', {
                    to: participantId,
                    candidate: event.candidate
                });
            }
        };

        // Handle ICE connection state changes
        pc.oniceconnectionstatechange = () => {
            console.log(`ICE connection state for ${participantId}: ${pc.iceConnectionState}`);
        };

        peerConnections.current.set(participantId, pc);
        return pc;
    }, [myStream, socket]);

    // Handle new participant joining
    const handleParticipantJoined = useCallback(async (data: { id: string; name: string; avatar?: string }) => {
        const participantId = data.id;
        
        console.log(`Handling participant joined: ${participantId}`);
        
        // Add participant to state
        setParticipants(prev => {
            const updated = new Map(prev);
            updated.set(participantId, {
                id: participantId,
                name: data.name || `User ${participantId.slice(-4)}`,
                avatar: data.avatar,
                isAudioEnabled: true,
                isVideoEnabled: true,
                isScreenSharing: false,
                joinedAt: new Date(),
                userId: participantId,
                userName: data.name || `User ${participantId.slice(-4)}`,
                isOnline: true,
            });
            return updated;
        });

        // Create peer connection and send offer if not already connected
        if (!connectedPeers.current.has(participantId)) {
            console.log(`Initiating connection to new participant: ${participantId}`);
            
            // Wait a short time to ensure the participant is ready to receive offers
            setTimeout(async () => {
                const pc = createPeerConnection(participantId);
                if (pc && socket) {
                    try {
                        const offer = await pc.createOffer();
                        await pc.setLocalDescription(offer);
                        
                        console.log(`Sending offer to: ${participantId}`, offer);
                        socket.emit('offer', {
                            to: participantId,
                            offer: offer
                        });
                        connectedPeers.current.add(participantId);
                    } catch (error) {
                        console.error('Error creating offer:', error);
                    }
                }
            }, 1000); // 1 second delay
        } else {
            console.log(`Already connected to participant: ${participantId}`);
        }
    }, [createPeerConnection, socket]);

    // Handle receiving offer
    const handleOffer = useCallback(async (data: { from: string; offer: RTCSessionDescriptionInit }) => {
        const { from: fromId, offer } = data;
        
        console.log('Received offer from:', fromId, offer);
        
        // Check if we already have a connection
        let pc = peerConnections.current.get(fromId);
        
        // If connection exists but in wrong state, close it and create new one
        if (pc && (pc.signalingState !== 'stable' && pc.signalingState !== 'have-remote-offer')) {
            console.log(`Closing unstable connection with ${fromId} in state ${pc.signalingState}`);
            pc.close();
            peerConnections.current.delete(fromId);
            // Set to undefined instead of null to match the expected type
            pc = undefined;
        }
        
        // Create new connection if needed
        if (!pc) {
            const newPc = createPeerConnection(fromId);
            // Only assign if we got a valid connection back
            if (newPc) {
                pc = newPc;
            }
        }
        
        if (pc && socket && offer && offer.type) {
            try {
                // Make sure offer has the right format
                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                
                console.log('Sending answer to:', fromId, answer);
                socket.emit('answer', {
                    to: fromId,
                    answer
                });
                
                // Mark as connected
                connectedPeers.current.add(fromId);
            } catch (error) {
                console.error('Error handling offer:', error);
            }
        } else {
            console.error('Invalid offer or failed to create peer connection', { 
                fromId, 
                offerValid: !!(offer && offer.type),
                pcExists: !!pc 
            });
        }
    }, [createPeerConnection, socket, roomId]);

    // Handle receiving answer
    const handleAnswer = useCallback(async (data: { from: string; answer: RTCSessionDescriptionInit }) => {
        const { from: fromId, answer } = data;
        
        console.log('Received answer from:', fromId, answer);
        
        const pc = peerConnections.current.get(fromId);
        if (pc && answer && answer.type) {
            try {
                // Check connection state before setting remote description
                if (pc.signalingState !== 'stable') {
                    console.log(`Connection state for ${fromId} is ${pc.signalingState}, proceeding with caution`);
                }
                
                // Make sure answer has the right format
                await pc.setRemoteDescription(new RTCSessionDescription(answer));
                console.log(`Successfully set remote description for ${fromId}`);
            } catch (error) {
                console.error('Error handling answer:', error);
            }
        } else {
            console.error('Invalid answer or peer connection not found', { fromId, answer, pcExists: !!pc });
        }
    }, []);

    // Handle ICE candidate
    const handleIceCandidate = useCallback(async (data: { from: string; candidate: RTCIceCandidateInit }) => {
        const { from: fromId, candidate } = data;
        
        console.log(`Received ICE candidate from ${fromId}`);
        
        const pc = peerConnections.current.get(fromId);
        if (pc) {
            try {
                if (pc.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                    console.log(`Added ICE candidate for ${fromId}`);
                } else {
                    console.warn(`Cannot add ICE candidate for ${fromId}, remote description not set yet`);
                    // Queue the candidate for later (could implement a queue system here)
                    setTimeout(async () => {
                        if (pc.remoteDescription) {
                            try {
                                await pc.addIceCandidate(new RTCIceCandidate(candidate));
                                console.log(`Added delayed ICE candidate for ${fromId}`);
                            } catch (error) {
                                console.error('Error adding delayed ICE candidate:', error);
                            }
                        }
                    }, 1000); // Try again after 1 second
                }
            } catch (error) {
                console.error('Error adding ICE candidate:', error);
            }
        } else {
            console.warn(`No peer connection found for ${fromId} when receiving ICE candidate`);
        }
    }, []);

    // Handle participant leaving
    const handleParticipantLeft = useCallback((data: { id: string }) => {
        const participantId = data.id;
        
        // Close peer connection
        const pc = peerConnections.current.get(participantId);
        if (pc) {
            pc.close();
            peerConnections.current.delete(participantId);
            connectedPeers.current.delete(participantId);
        }

        // Remove from participants
        setParticipants(prev => {
            const updated = new Map(prev);
            updated.delete(participantId);
            return updated;
        });
    }, []);
    
    // Socket event listeners
    useEffect(() => {
        if (!socket) return;
        
        // Debug incoming socket events
        console.log('Setting up socket event listeners for group chat');
        
        socket.on('participant-joined', (data: any) => {
            console.log('Participant joined:', data);
            handleParticipantJoined(data);
        });
        socket.on('offer', (data: any) => handleOffer(data));
        socket.on('answer', (data: any) => handleAnswer(data));
        socket.on('ice-candidate', (data: any) => handleIceCandidate(data));
        socket.on('participant-left', (data: any) => handleParticipantLeft(data));
        
        socket.on('room-info', (data: { name: string; participantCount: number }) => {
            setRoomInfo(data);
        });
        
        // Handle existing participants
        socket.on('existing-participants', async (data: { participants: Array<{ id: string; name: string; avatar?: string }> }) => {
            console.log('Received existing participants:', data.participants);
            
            // Add participants to state
            const participantsMap = new Map(participants);
            
            // Create peer connections for each existing participant
            for (const participant of data.participants) {
                participantsMap.set(participant.id, {
                    id: participant.id,
                    name: participant.name || `User ${participant.id.slice(-4)}`,
                    avatar: participant.avatar,
                    isAudioEnabled: true,
                    isVideoEnabled: true,
                    isScreenSharing: false,
                    joinedAt: new Date(),
                    userId: participant.id,
                    userName: participant.name || `User ${participant.id.slice(-4)}`,
                    isOnline: true,
                });
                
                // Create peer connection and send offer if not already connected
                if (myStream && !connectedPeers.current.has(participant.id)) {
                    const pc = createPeerConnection(participant.id);
                    if (pc) {
                        try {
                            const offer = await pc.createOffer();
                            await pc.setLocalDescription(offer);
                            
                            socket.emit('offer', {
                                to: participant.id,
                                offer
                            });
                            connectedPeers.current.add(participant.id);
                        } catch (error) {
                            console.error('Error creating offer:', error);
                        }
                    }
                }
            }
            
            setParticipants(participantsMap);
        });

        return () => {
            socket.off('participant-joined');
            socket.off('offer');
            socket.off('answer');
            socket.off('ice-candidate');
            socket.off('participant-left');
            socket.off('room-info');
            socket.off('existing-participants');
        };
    }, [socket, handleParticipantJoined, handleOffer, handleAnswer, handleIceCandidate, handleParticipantLeft, myStream, createPeerConnection, roomId, participants]);
    
    // Initialize on component mount
    useEffect(() => {
        if (socket && roomId) {
            joinRoom();
        }

        return () => {
            // Cleanup on unmount
            if (myStream) {
                myStream.getTracks().forEach(track => track.stop());
            }
            
            peerConnections.current.forEach(pc => pc.close());
            peerConnections.current.clear();
            connectedPeers.current.clear();
        };
    }, [socket, roomId, joinRoom]);

    // Media controls
    const toggleAudio = useCallback(() => {
        if (myStream) {
            const audioTrack = myStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsAudioEnabled(audioTrack.enabled);
                
                // Notify other participants
                if (socket) {
                    socket.emit('audio-toggle', { roomId, enabled: audioTrack.enabled });
                }
            }
        }
    }, [myStream, socket, roomId]);

    const toggleVideo = useCallback(() => {
        if (myStream) {
            const videoTrack = myStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoEnabled(videoTrack.enabled);
                
                // Notify other participants
                if (socket) {
                    socket.emit('video-toggle', { roomId, enabled: videoTrack.enabled });
                }
            }
        }
    }, [myStream, socket, roomId]);

    const toggleScreenShare = useCallback(async () => {
        try {
            if (!isScreenSharing) {
                // Start screen sharing
                const screenStream = await navigator.mediaDevices.getDisplayMedia({
                    video: true,
                    audio: true
                });

                // Replace video track in all peer connections
                const videoTrack = screenStream.getVideoTracks()[0];
                peerConnections.current.forEach(pc => {
                    const sender = pc.getSenders().find(s => 
                        s.track && s.track.kind === 'video'
                    );
                    if (sender) {
                        sender.replaceTrack(videoTrack);
                    }
                });

                // Update local video
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = screenStream;
                }

                setIsScreenSharing(true);

                // Handle screen share end
                videoTrack.onended = () => {
                    toggleScreenShare();
                };
            } else {
                // Stop screen sharing and return to camera
                if (myStream) {
                    const videoTrack = myStream.getVideoTracks()[0];
                    peerConnections.current.forEach(pc => {
                        const sender = pc.getSenders().find(s => 
                            s.track && s.track.kind === 'video'
                        );
                        if (sender) {
                            sender.replaceTrack(videoTrack);
                        }
                    });

                    if (localVideoRef.current) {
                        localVideoRef.current.srcObject = myStream;
                    }
                }
                setIsScreenSharing(false);
            }
        } catch (error) {
            console.error('Error toggling screen share:', error);
            setError('Failed to share screen. Please try again.');
        }
    }, [isScreenSharing, myStream]);

    const leaveRoom = useCallback(() => {
        if (socket) {
            socket.emit('leave-group-room', { roomId });
        }
        
        // Cleanup
        if (myStream) {
            myStream.getTracks().forEach(track => track.stop());
        }
        
        peerConnections.current.forEach(pc => pc.close());
        peerConnections.current.clear();
        
        router.push('/lobby');
    }, [socket, roomId, myStream, router]);

    const copyRoomLink = useCallback(() => {
        const roomLink = `${window.location.origin}/group/${roomId}`;
        navigator.clipboard.writeText(roomLink);
        // You could add a toast notification here
    }, [roomId]);

    // Calculate video layout classes
    const getVideoLayoutClasses = useCallback((participantCount: number, layout: VideoLayout) => {
        // Base gap and padding
        const baseClasses = 'gap-4 p-4';
        switch (layout) {
            case 'spotlight':
                return {
                    container: `grid grid-cols-4 ${baseClasses} auto-rows-fr`,
                    mainVideo: 'col-span-3 row-span-3',
                    otherVideos: 'col-span-1'
                };
            case 'sidebar':
                return {
                    container: `grid grid-cols-5 ${baseClasses} auto-rows-fr`,
                    mainVideo: 'col-span-4',
                    otherVideos: 'col-span-1'
                };
            case 'grid':
            default:
                if (participantCount <= 1) return { container: `grid grid-cols-1 ${baseClasses}` };
                if (participantCount <= 4) return { container: `grid grid-cols-2 ${baseClasses}` };
                if (participantCount <= 9) return { container: `grid grid-cols-3 ${baseClasses}` };
                return { container: `grid grid-cols-4 ${baseClasses}` };
        }
    }, []);

    const participantArray = Array.from(participants.values());
    const totalParticipants = participantArray.length + 1; // +1 for self

    const groupChatBoxParticipants = participantArray.map(mapParticipantToGroupChatBoxParticipant);

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
            {/* Header */}
            <div className="bg-black/20 backdrop-blur-sm border-b border-white/10 p-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <h1 className="text-xl font-semibold text-white">{roomInfo.name}</h1>
                        <div className="flex items-center space-x-2 text-gray-300">
                            <Users className="h-4 w-4" />
                            <span className="text-sm">{totalParticipants} participants</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={copyRoomLink}
                            className="text-white hover:bg-white/10"
                        >
                            <Copy className="h-4 w-4 mr-2" />
                            Copy Link
                        </Button>
                        
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                            className="text-white hover:bg-white/10"
                        >
                            <Settings className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Error Alert */}
            {error && (
                <div className="p-4">
                    <Alert className="bg-red-500/10 border-red-500/20">
                        <AlertDescription className="text-red-200">
                            {error}
                        </AlertDescription>
                    </Alert>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 p-4">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-full">
                    {/* Video Grid */}
                    <div className="lg:col-span-3">
                        <div className="flex items-center justify-center space-x-4 mb-4">
                        <Button
                            variant={videoLayout === 'grid' ? 'default' : 'secondary'}
                            size="sm"
                            onClick={() => setVideoLayout('grid')}
                            className="flex items-center space-x-2"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="7" height="7" />
                                <rect x="14" y="3" width="7" height="7" />
                                <rect x="3" y="14" width="7" height="7" />
                                <rect x="14" y="14" width="7" height="7" />
                            </svg>
                            <span>Grid</span>
                        </Button>
                        <Button
                            variant={videoLayout === 'spotlight' ? 'default' : 'secondary'}
                            size="sm"
                            onClick={() => setVideoLayout('spotlight')}
                            className="flex items-center space-x-2"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="18" height="12" />
                                <rect x="3" y="17" width="5" height="4" />
                                <rect x="9.5" y="17" width="5" height="4" />
                                <rect x="16" y="17" width="5" height="4" />
                            </svg>
                            <span>Spotlight</span>
                        </Button>
                        <Button
                            variant={videoLayout === 'sidebar' ? 'default' : 'secondary'}
                            size="sm"
                            onClick={() => setVideoLayout('sidebar')}
                            className="flex items-center space-x-2"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="13" height="18" />
                                <rect x="18" y="3" width="3" height="3" />
                                <rect x="18" y="8" width="3" height="3" />
                                <rect x="18" y="13" width="3" height="3" />
                                <rect x="18" y="18" width="3" height="3" />
                            </svg>
                            <span>Sidebar</span>
                        </Button>
                    </div>
                    <div className={getVideoLayoutClasses(totalParticipants, videoLayout).container}>
                            {/* Local Video */}
                            <div className={`relative bg-gray-800 rounded-xl overflow-hidden aspect-video ${videoLayout === 'spotlight' ? getVideoLayoutClasses(totalParticipants, videoLayout).mainVideo : ''}`}>
                                <video
                                    ref={localVideoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                />
                                
                                {/* Local Video Overlay */}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent">
                                    <div className="absolute bottom-4 left-4">
                                        <div className="flex items-center space-x-2">
                                            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                                                <span className="text-white text-sm font-medium">You</span>
                                            </div>
                                            <span className="text-white text-sm font-medium">You</span>
                                        </div>
                                    </div>
                                    
                                    {/* Status indicators */}
                                    <div className="absolute top-4 right-4 flex space-x-2">
                                        {!isAudioEnabled && (
                                            <div className="bg-red-500 rounded-full p-1">
                                                <MicOff className="h-3 w-3 text-white" />
                                            </div>
                                        )}
                                        {!isVideoEnabled && (
                                            <div className="bg-red-500 rounded-full p-1">
                                                <VideoOff className="h-3 w-3 text-white" />
                                            </div>
                                        )}
                                        {isScreenSharing && (
                                            <div className="bg-green-500 rounded-full p-1">
                                                <Monitor className="h-3 w-3 text-white" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Remote Videos */}
                            {participantArray.map((participant, index) => (
                                <div 
                                    key={participant.id} 
                                    className={`relative bg-gray-800 rounded-xl overflow-hidden aspect-video ${
                                        videoLayout === 'spotlight' && index === 0 && !isScreenSharing ? getVideoLayoutClasses(totalParticipants, videoLayout).mainVideo : 
                                        videoLayout === 'spotlight' ? getVideoLayoutClasses(totalParticipants, videoLayout).otherVideos : ''
                                    } ${
                                        videoLayout === 'sidebar' && index === 0 ? getVideoLayoutClasses(totalParticipants, videoLayout).mainVideo : 
                                        videoLayout === 'sidebar' ? getVideoLayoutClasses(totalParticipants, videoLayout).otherVideos : ''
                                    }`}
                                >
                                    {participant.stream ? (
                                        <video
                                            autoPlay
                                            playsInline
                                            ref={(el) => {
                                                if (el && participant.stream) el.srcObject = participant.stream;
                                            }}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <div className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                                                <span className="text-white text-xl font-medium">
                                                    {participant.name.charAt(0).toUpperCase()}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                    
                                    {/* Participant Overlay */}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent">
                                        <div className="absolute bottom-4 left-4">
                                            <div className="flex items-center space-x-2">
                                                <div className="w-8 h-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                                                    <span className="text-white text-sm font-medium">
                                                        {participant.name.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <span className="text-white text-sm font-medium">{participant.name}</span>
                                            </div>
                                        </div>
                                        
                                        {/* Status indicators */}
                                        <div className="absolute top-4 right-4 flex space-x-2">
                                            {!participant.isAudioEnabled && (
                                                <div className="bg-red-500 rounded-full p-1">
                                                    <MicOff className="h-3 w-3 text-white" />
                                                </div>
                                            )}
                                            {!participant.isVideoEnabled && (
                                                <div className="bg-red-500 rounded-full p-1">
                                                    <VideoOff className="h-3 w-3 text-white" />
                                                </div>
                                            )}
                                            {participant.isScreenSharing && (
                                                <div className="bg-green-500 rounded-full p-1">
                                                    <Monitor className="h-3 w-3 text-white" />
                                                </div>
                                            )}
                                            {!participant.isOnline && (
                                                <div className="bg-red-500 rounded-full p-1">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <circle cx="12" cy="12" r="10"></circle>
                                                        <line x1="15" y1="9" x2="9" y2="15"></line>
                                                    </svg>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Chat Panel - Desktop */}
                    <div className="hidden lg:block">
                        {socket && (
                            <div className="h-full">
                                <GroupChatBox
                                    socket={socket}
                                    roomId={roomId}
                                    userId={socket.id as string}
                                    userName="You"
                                    participants={groupChatBoxParticipants}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50">
                <div className="bg-black/80 backdrop-blur-sm rounded-full shadow-2xl p-4 flex items-center space-x-4">
                    {/* Audio Toggle */}
                    <Button
                        variant={isAudioEnabled ? "secondary" : "destructive"}
                        size="icon"
                        className="rounded-full"
                        onClick={toggleAudio}
                    >
                        {isAudioEnabled ? (
                            <Mic className="h-5 w-5" />
                        ) : (
                            <MicOff className="h-5 w-5" />
                        )}
                    </Button>

                    {/* Video Toggle */}
                    <Button
                        variant={isVideoEnabled ? "secondary" : "destructive"}
                        size="icon"
                        className="rounded-full"
                        onClick={toggleVideo}
                    >
                        {isVideoEnabled ? (
                            <Video className="h-5 w-5" />
                        ) : (
                            <VideoOff className="h-5 w-5" />
                        )}
                    </Button>

                    {/* Screen Share */}
                    <Button
                        variant={isScreenSharing ? "default" : "secondary"}
                        size="icon"
                        className="rounded-full"
                        onClick={toggleScreenShare}
                    >
                        {isScreenSharing ? (
                            <MonitorOff className="h-5 w-5" />
                        ) : (
                            <Monitor className="h-5 w-5" />
                        )}
                    </Button>

                    {/* Mobile Chat Toggle */}
                    <Button
                        variant="secondary"
                        size="icon"
                        className="rounded-full lg:hidden relative"
                        onClick={() => setIsChatOpen(!isChatOpen)}
                    >
                        <MessageCircle className="h-5 w-5" />
                        <span id="chat-notification-badge" className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 items-center justify-center" style={{display: 'none'}}></span>
                    </Button>

                    {/* Leave Room */}
                    <Button
                        variant="destructive"
                        size="icon"
                        className="rounded-full"
                        onClick={leaveRoom}
                    >
                        <PhoneOff className="h-5 w-5" />
                    </Button>
                </div>
            </div>

            {/* Mobile Chat Popup */}
            {isChatOpen && socket && (
                <div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-end sm:items-center justify-center lg:hidden">
                    <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col w-full sm:w-[400px] max-h-[80vh] transform transition-all duration-300 ease-in-out">
                        <div className="p-4 border-b flex justify-between items-center bg-gradient-to-r from-indigo-500 to-purple-600 rounded-t-2xl">
                            <h3 className="font-semibold text-white">Group Chat</h3>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-white hover:bg-white/20"
                                onClick={() => setIsChatOpen(false)}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </Button>
                        </div>
                        <div className="flex-1 overflow-hidden">
                            <GroupChatBox
                                socket={socket}
                                roomId={roomId}
                                userId={socket.id as string}
                                userName="You"
                                participants={groupChatBoxParticipants}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GroupChatPage;
