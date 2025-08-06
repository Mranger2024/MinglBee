// app/room/[roomId]/page.tsx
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
    MessageCircle
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Image from "next/image";
import { ChatBox } from "@/components/ui/chat-box";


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


interface Profile {
  id: string;
  display_name?: string;
  avatar_url?: string | null;
  // We only need id, display_name and avatar_url for the video chat UI
  // Any other fields from the profiles table will be available but not explicitly typed
  [key: string]: any;
}


interface RemoteUserProfile {
    id: string;
    displayName?: string;
    avatarUrl?: string | null;
}

const RoomPage = () => {
    const roomId = typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '';
    const [isChatOpen, setIsChatOpen] = useState(false);
    const socket = useSocket();
    const [remoteSocketId, setRemoteSocketId] = useState<string | null>(null);
    const [myStream, setMyStream] = useState<MediaStream>();
    const [remoteStream, setRemoteStream] = useState<MediaStream>();
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isCallInitiator, setIsCallInitiator] = useState(false);
    const [myProfile, setMyProfile] = useState<Profile | null>(null);
    const [userProfiles, setUserProfiles] = useState<Map<string, Profile>>(new Map());
    const [userEmail, setUserEmail] = useState<string>("");
    const [roomUsers, setRoomUsers] = useState<RoomUser[]>([]);
    const [remoteUserProfile, setRemoteUserProfile] = useState<RemoteUserProfile | null>(null);



    // Function to share profile info with remote peer
    const shareProfileInfo = useCallback(() => {
        if (!remoteSocketId || !socket) return;
        
        const profileData = {
            id: userEmail,
            displayName: myProfile?.display_name || userEmail || 'Me',
            avatarUrl: myProfile?.avatar_url
        };
        
        console.log('Sharing profile info with remote peer:', profileData);
        socket.emit('profile-info', { to: remoteSocketId, from: socket.id, profileData });
    }, [remoteSocketId, socket, userEmail, myProfile]);
    
    const handleUserJoined = useCallback(({ id }: UserJoinedData) => {
        console.log(`Email ${id} joined room`);
        setRemoteSocketId(id);
    }, []);

    const handleCallUser = useCallback(async () => {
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
            
            // Share profile info when starting a call
            shareProfileInfo();
        }
    }, [remoteSocketId, socket, shareProfileInfo]);

    const handleIncommingCall = useCallback(
        async ({ from, offer }: CallData) => {
            setRemoteSocketId(from);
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
                
                // Share profile info when answering a call
                if (myProfile) {
                    shareProfileInfo();
                }
            }
        },
        [socket]
    );

    const sendStreams = useCallback(() => {
        if (!myStream || !peer.peer) return;
        console.log('Sending streams to remote peer...');
        
        try {
            // Instead of removing and adding tracks which can cause SDP order issues,
            // we'll use replaceTrack for existing senders or create new ones if needed
            const audioTrack = myStream.getAudioTracks()[0];
            const videoTrack = myStream.getVideoTracks()[0];
            
            // Get existing senders
            const senders = peer.peer.getSenders();
            const audioSender = senders.find(sender => sender.track?.kind === 'audio');
            const videoSender = senders.find(sender => sender.track?.kind === 'video');
            
            // Replace or add audio track
            if (audioTrack) {
                if (audioSender) {
                    console.log('Replacing existing audio track');
                    audioSender.replaceTrack(audioTrack);
                } else {
                    console.log('Adding new audio track');
                    peer.peer.addTrack(audioTrack, myStream);
                }
            }
            
            // Replace or add video track
            if (videoTrack) {
                if (videoSender) {
                    console.log('Replacing existing video track');
                    videoSender.replaceTrack(videoTrack);
                } else {
                    console.log('Adding new video track');
                    peer.peer.addTrack(videoTrack, myStream);
                }
            }
            
            console.log('Streams updated successfully');
            
            // Only create a new offer if we're in a stable state
            if (remoteSocketId && peer.peer.signalingState === 'stable') {
                console.log('Creating new offer for:', remoteSocketId);
                peer.peer.createOffer({
                    offerToReceiveAudio: true,
                    offerToReceiveVideo: true
                }).then(offer => {
                    return peer.peer?.setLocalDescription(offer);
                }).then(() => {
                    // Only send the offer after local description is set
                    const offer = peer.peer?.localDescription;
                    socket.emit('peer-nego-needed', { to: remoteSocketId, offer });
                }).catch(err => {
                    console.error('Error creating or setting offer:', err);
                });
            }
        } catch (err) {
            console.error('Error sending streams:', err);
        }
    }, [myStream, remoteSocketId, socket]);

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

    useEffect(() => {
        if (!peer.peer) return;
        peer.peer.addEventListener("track", async (ev: RTCTrackEvent) => {
            const remoteStream = ev.streams;
            console.log("GOT TRACKS!!");
            setRemoteStream(remoteStream[0]);
        });
    }, []);

    // Handle receiving profile info from remote peer
    const handleProfileInfo = useCallback((data: { profileData: RemoteUserProfile, from: string }) => {
        console.log('Received profile info from remote peer:', data.from, data.profileData);
        if (data.profileData) {
            setRemoteUserProfile(data.profileData);
            // Also set the user email if it's provided and we don't have it yet
            if (data.profileData.id && !userEmail) {
                setUserEmail(data.profileData.id);
            }
        }
    }, [userEmail]);
    
    // Effect to share profile whenever it changes or remote peer changes
    useEffect(() => {
        if (remoteSocketId) {
            shareProfileInfo();
        }
    }, [myProfile, remoteSocketId, userEmail, shareProfileInfo]);

    useEffect(() => {
        socket.on("user-joined", handleUserJoined);
        socket.on("offer", handleIncommingCall);
        socket.on("answer", handleCallAccepted);
        socket.on("peer-nego-needed", handleNegoNeedIncomming);
        socket.on("peer-nego-final", handleNegoNeedFinal);
        socket.on("profile-info", handleProfileInfo);

        return () => {
            socket.off("user-joined", handleUserJoined);
            socket.off("offer", handleIncommingCall);
            socket.off("answer", handleCallAccepted);
            socket.off("peer-nego-needed", handleNegoNeedIncomming);
            socket.off("peer-nego-final", handleNegoNeedFinal);
            socket.off("profile-info", handleProfileInfo);
            
        };
        
    }, [
        socket,
        handleUserJoined,
        handleIncommingCall,
        handleCallAccepted,
        handleNegoNeedIncomming,
        handleNegoNeedFinal,
        handleProfileInfo,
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

    // We won't try to fetch profiles for other room users since socket IDs aren't valid UUIDs
    useEffect(() => {
      const fetchUserProfiles = async () => {
          try {
              // We'll only use the current user's profile from auth
              // and not try to fetch profiles for other users by socket ID
              console.log('Room users updated:', roomUsers);
              
              // For debugging purposes, log the room users
              if (roomUsers.length > 0) {
                  console.log(`Room has ${roomUsers.length} users`);
                  roomUsers.forEach(user => {
                      console.log(`User: id=${user.id}, email=${user.email || 'none'}`);
                  });
              }
              
              // We'll rely on the current user profile fetched in the other useEffect
              // and just use basic info for other users
              
          } catch (err: any) {
              console.error('Unexpected error in room users handling:', err?.message || err);
          }
      };
      
      fetchUserProfiles();
  }, [roomUsers]);
  
 

    return (
        <div className=" bg-gradient-to-b from-gray-50 to-gray-100 ">
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex items-center justify-between ">
                    <div className="flex items-center justify-between space-x-5 mt-5 ml-5">
                        <Video className="w-6 h-6 text-blue-500" />
                        <h1 className="text-2xl font-bold">Video Chat Room</h1>
                    </div>
                 <div className="mt-5 mr-5">
                    <Badge variant={remoteSocketId ? "default" : "secondary"}>
                        {remoteSocketId ? "Connected" : "Waiting for peer"}
                    </Badge>
                 </div>
                </div>

                {!remoteSocketId && (
                    <Alert>
                        <AlertDescription>
                            Waiting for someone to join. Share this room link with others to start a video chat.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 md:gap-4 gap-1 md:mb-5 mb-1 md:mt-1">

                   <div className="">
                    {myStream && (
                        
                            <div className="relative bg-black md:rounded-lg  md:overflow-hidden md:mb-6 mb-1">
                                    <ReactPlayer
                                        playing
                                        muted
                                        height="80%"
                                        width="100%"
                                        url={myStream}
                                        className="aspect-video"
                                    />
                                    <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 p-2 rounded-lg flex items-center gap-2">
                                        {myProfile?.avatar_url ? (
                                            <div className="relative w-8 h-8 overflow-hidden rounded-full">
                                                <Image 
                                                    src={myProfile.avatar_url} 
                                                    alt={myProfile.display_name || 'Me'} 
                                                    fill 
                                                    className="object-cover" 
                                                />
                                            </div>
                                        ) : (
                                            <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white">
                                                {(myProfile?.display_name || 'Me').charAt(0).toUpperCase()}
                                            </div>
                                        )}
                                        <span className="text-white text-sm font-medium">
                                            {myProfile?.display_name || 'Me'}
                                        </span>
                                    </div>
                                </div>

                       
                    )}

                    {remoteStream && (
                        
                            <div className="relative bg-black rounded-lg overflow-hidden">
                                            <ReactPlayer
                                                playing={true}
                                                muted={false}
                                                height="80%"
                                                width="100%"
                                                url={remoteStream}
                                                className="aspect-video"
                                            />
                                            <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 p-2 rounded-lg flex items-center gap-2 ">
                                                {remoteUserProfile?.avatarUrl ? (
                                                    <div className="relative w-8 h-8 overflow-hidden rounded-full">
                                                        <Image 
                                                            src={remoteUserProfile.avatarUrl} 
                                                            alt={remoteUserProfile.displayName || 'Participant'} 
                                                            fill 
                                                            className="object-cover" 
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white">
                                                        {remoteUserProfile?.displayName ? 
                                                            remoteUserProfile.displayName.charAt(0).toUpperCase() : 
                                                            remoteUserProfile?.id ? 
                                                                remoteUserProfile.id.charAt(0).toUpperCase() : 'P'}
                                                    </div>
                                                )}
                                                <span className="text-white text-sm font-medium">
                                                    {remoteUserProfile?.displayName || remoteUserProfile?.id || 'Participant'}
                                                </span>
                                            </div>
                                        </div>
            
                    )}

                </div>  
                    
                
                    {/* Chat Box Component - Desktop */}
                    {myStream && socket && (
                        <div className="hidden md:block h-[80vh]">
                            <ChatBox 
                                socket={socket} 
                                roomId={roomId || ''} 
                                userId={socket.id || ''} 
                                remoteSocketId={remoteSocketId}
                            />
                        </div>
                        
                    )}

                    <div className="fixed bottom-6 md:left-3/4 left-1/2 md:transform -translate-x-1/2">
                                        <div className="bg-white rounded-full shadow-lg p-4 flex items-center mt-4 justify-center space-x-4 ">
                                            {myStream && (
                                                <>
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        onClick={toggleAudio}
                                                        className={!isAudioEnabled ? "bg-red-100" : ""}
                                                    >
                                                        {isAudioEnabled ? (
                                                            <Mic className="h-4 w-4" />
                                                        ) : (
                                                            <MicOff className="h-4 w-4 text-red-500" />
                                                        )}
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        onClick={toggleVideo}
                                                        className={!isVideoEnabled ? "bg-red-100" : ""}
                                                    >
                                                        {isVideoEnabled ? (
                                                            <VideoIcon className="h-4 w-4" />
                                                        ) : (
                                                            <VideoOff className="h-4 w-4 text-red-500" />
                                                        )}
                                                    </Button>
                                                </>
                                            )}
                                            {!isCallInitiator && remoteSocketId && myStream && (
                                                <Button
                                                    onClick={sendStreams}
                                                    className="bg-green-500 hover:bg-green-600"
                                                >
                                                    <Phone className="mr-2 h-4 w-4" />
                                                    Answer Call
                                                </Button>
                                            )}
                                            
                                            
                                            {myStream && (
                                                <Button
                                                    variant="destructive"
                                                    onClick={() => {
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
                                                            peer.peer = null;
                                                        }
                                                        setRemoteSocketId(null);
                                                        setIsCallInitiator(false);
                                                        window.location.href = '/lobby';
                                                    }}
                                                >
                                                    <PhoneOff className=" h-4 w-4" />
                                                    
                                                </Button>
                                            )}

                                            {myStream && ( 
                                                <Button
                                                    variant="secondary"
                                                    size="icon"
                                                    className=" md:hidden rounded-full shadow-lg bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-xl transition-all duration-300 relative"
                                                    onClick={() => setIsChatOpen(!isChatOpen)}
                                                >
                                                    <MessageCircle className="h-5 w-5 text-white" />
                                                    {/* Notification Badge - This will automatically show when there are unread messages */}
                                                    <span id="chat-notification-badge" className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 items-center justify-center" style={{display: 'none'}}></span>
                                                </Button>
                                            )}
                                        

                                        </div>
                        </div>
                    

                    {/* Mobile Chat Button and Popup */}
                    {myStream && socket && (
                        <div className="md:hidden">
                           
                            {/* Mobile Chat Popup */}
                            {isChatOpen && (
                                <div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-end sm:items-center justify-center">
                                    <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col w-full sm:w-[400px] max-h-[80vh] transform transition-all duration-300 ease-in-out">
                                        <div className=" bg-transparent  ">
                                            
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-white hover:bg-white/20 rounded-full mb-2 shadow-lg bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-xl transition-all duration-300 "
                                                onClick={() => setIsChatOpen(false)}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                            </Button>
                                        </div>
                                        <div className="flex-1 overflow-hidden">
                                            <ChatBox 
                                                socket={socket} 
                                                roomId={roomId || ''} 
                                                userId={socket.id || ''} 
                                                remoteSocketId={remoteSocketId}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}                              
             
                                    
               

          </div>

                {!myStream && (
                     <div className="flex flex-col items-center justify-center py-12">
                         <div className="glass-card rounded-2xl p-8 backdrop-blur-md max-w-md w-full text-center">
                             <div className="h-16 w-16 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg mx-auto mb-6">
                                 <Video className="h-8 w-8 text-white" />
                             </div>
                             <h2 className="text-2xl font-semibold mb-3">Join Video Conference</h2>
                             <p className="text-white/70 mb-8">Click the button below to join the video conference</p>
                             <Button 
                                 onClick={handleCallUser}
                                 className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:shadow-lg transition-all duration-300 py-6 px-8 rounded-xl w-full"
                             >
                                 <Video className="mr-2 h-5 w-5" />
                                 Join Conference
                             </Button>
                         </div>
                     </div>
                     )}
            </div>
        </div>
    );
};

export default RoomPage;
