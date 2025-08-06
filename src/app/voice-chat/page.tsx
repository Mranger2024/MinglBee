"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSocket } from "@/context/SocketProvider";
import peer from "@/service/peer";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, PhoneOff, SkipForward, Loader } from "lucide-react";
import "@/app/globals.css";

interface VoiceMatchFound {
  partnerId: string;
  roomId: string;
  partnerAnonymousId: string;
}

interface OfferData {
  from: string;
  offer: RTCSessionDescriptionInit;
}

interface AnswerData {
  from: string;
  answer: RTCSessionDescriptionInit;
}

interface IceData {
  from: string;
  candidate: RTCIceCandidateInit;
}

const VoiceChatPage = () => {
  const socket = useSocket();
  const [remoteSocketId, setRemoteSocketId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [connected, setConnected] = useState(false);
  const [myStream, setMyStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  /* --------------------------- Peer Helpers --------------------------- */
  const setupPeerListeners = useCallback(() => {
    if (!peer.peer || !socket) return;

    peer.peer.ontrack = (ev) => {
      const [stream] = ev.streams;
      setRemoteStream(stream);
    };

    peer.peer.onicecandidate = (ev) => {
      if (ev.candidate && remoteSocketId) {
        socket.emit("ice-candidate", { to: remoteSocketId, candidate: ev.candidate });
      }
    };
  }, [socket, remoteSocketId]);

  /* --------------------------- Start Chat ---------------------------- */
  const startVoiceChat = useCallback(async () => {
    if (!socket) return;

    setSearching(true);
    setConnected(false);
    setRemoteSocketId(null);
    setRemoteStream(null);

    // Reset peer and create fresh connection
    peer.resetConnection();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMyStream(stream);
      // Add tracks to peer connection
      stream.getTracks().forEach((track) => peer.peer?.addTrack(track, stream));

      setupPeerListeners();

      socket.emit("join-voice-chat");
    } catch (err) {
      console.error("Error accessing microphone", err);
      setSearching(false);
    }
  }, [socket, setupPeerListeners]);

  /* --------------------- Socket Event Handlers ----------------------- */
  const handleVoiceMatchFound = useCallback(
    async ({ partnerId }: VoiceMatchFound) => {
      if (!socket) return;
      console.log("Voice match found with", partnerId);
      setRemoteSocketId(partnerId);
      setSearching(false);
      setConnected(true);

      // Ensure peer listeners have the correct partner ID
      setupPeerListeners();

      // Send offer after slight delay to allow tracks to settle
      setTimeout(async () => {
        try {
          const offer = await peer.getOffer();
          if (offer) {
            socket.emit("offer", { to: partnerId, offer });
          }
        } catch (e) {
          console.error("Failed to create offer", e);
        }
      }, 500);
    },
    [socket, setupPeerListeners]
  );

  const handleIncomingCall = useCallback(
    async ({ from, offer }: OfferData) => {
      if (!peer.peer || !socket) return;
      setRemoteSocketId(from);
      setConnected(true);
      setSearching(false);

      const answer = await peer.getAnswer(offer);
      if (answer) {
        socket.emit("answer", { to: from, answer });
      }
    },
    [socket]
  );

  const handleAnswer = useCallback(
    async ({ from, answer }: AnswerData) => {
      if (!peer.peer) return;
      await peer.setLocalDescription(answer);
    },
    []
  );

  const handleIceCandidate = useCallback(
    async ({ from, candidate }: IceData) => {
      if (!peer.peer) return;
      try {
        await peer.peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.error("Error adding ICE candidate", e);
      }
    },
    []
  );

  const handleVoiceEnded = useCallback(() => {
    cleanup();
  }, []);

  /* --------------------------- Cleanup ------------------------------- */
  const cleanup = () => {
    setConnected(false);
    setRemoteSocketId(null);
    setRemoteStream(null);
    peer.resetConnection();
  };

  /* ------------------------- UI Actions ------------------------------ */
  const toggleMute = () => {
    if (!myStream) return;
    myStream.getAudioTracks().forEach((t) => (t.enabled = !t.enabled));
    setIsAudioEnabled((prev) => !prev);
  };

  const skipChat = () => {
    if (socket && remoteSocketId) {
      socket.emit("skip-voice-chat");
    }
    cleanup();
    startVoiceChat();
  };

  const endChat = () => {
    if (socket) socket.emit("leave-voice-chat");
    cleanup();
  };

  /* ---------------------- Attach Socket Events ----------------------- */
  useEffect(() => {
    if (!socket) return;

    socket.on("voice-match-found", handleVoiceMatchFound);
    socket.on("waiting-for-voice-match", () => setSearching(true));
    socket.on("voice-chat-ended", handleVoiceEnded);
    socket.on("offer", handleIncomingCall);
    socket.on("answer", handleAnswer);
    socket.on("ice-candidate", handleIceCandidate);

    return () => {
      socket.off("voice-match-found", handleVoiceMatchFound);
      socket.off("waiting-for-voice-match", () => setSearching(true));
      socket.off("voice-chat-ended", handleVoiceEnded);
      socket.off("offer", handleIncomingCall);
      socket.off("answer", handleAnswer);
      socket.off("ice-candidate", handleIceCandidate);
    };
  }, [socket, handleVoiceMatchFound, handleIncomingCall, handleAnswer, handleIceCandidate, handleVoiceEnded]);

  /* ------------------ Attach Remote Stream to Audio ------------------ */
  useEffect(() => {
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  /* ---------------------------- Render ------------------------------- */
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 text-white p-4 relative overflow-hidden">
      {/* Background inspirational text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 pointer-events-none select-none">
        <span className="text-6xl md:text-7xl font-extrabold text-white/5">Share Your Feelings</span>
        <span className="text-4xl md:text-5xl font-extrabold text-white/5">Be Respectful</span>
        <span className="text-4xl md:text-5xl font-extrabold text-white/5">Stay Safe</span>
      </div>
      <div className="w-full max-w-md bg-white/10 backdrop-blur-sm rounded-xl shadow-2xl p-6 flex flex-col items-center space-y-6 relative z-10">
        {!connected && !searching && (
          <>
            {/* Microphone Emoji with subtle bounce */}
            <div className="text-6xl animate-bounce">🎤</div>
            <h2 className="text-2xl font-bold text-center">Anonymous Voice Chat</h2>
            <p className="text-center text-sm text-white/80">
              Connect with a random stranger for a voice-only conversation.
            </p>
            <Button
              className="bg-gradient-to-r from-green-400 to-blue-500 hover:from-green-500 hover:to-blue-600 text-white w-full"
              onClick={startVoiceChat}
            >
              Start Chat
            </Button>
          </>
        )}

        {searching && (
          <div className="flex flex-col items-center space-y-4">
            {/* Magnifying glass emoji with bounce */}
            <div className="text-5xl animate-bounce">🔍</div>
            <p className="animate-pulse">Searching for a partner...</p>
            <Loader className="h-8 w-8 text-white animate-spin" />
            <Button variant="secondary" onClick={endChat}>
              Cancel
            </Button>
          </div>
        )}

        {connected && (
          <>
            <audio ref={remoteAudioRef} autoPlay playsInline />
            {/* Speaker emoji with subtle pulse */}
            <div className="text-5xl animate-pulse mb-2">🔊</div>
            <h2 className="text-xl font-semibold">Connected!</h2>
            <div className="flex space-x-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleMute}
                className="bg-white/20 hover:bg-white/30"
              >
                {isAudioEnabled ? (
                  <Mic className="h-6 w-6" />
                ) : (
                  <MicOff className="h-6 w-6" />
                )}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={skipChat}
                className="bg-white/20 hover:bg-white/30"
              >
                <SkipForward className="h-6 w-6" />
              </Button>

              <Button
                variant="destructive"
                size="icon"
                onClick={endChat}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default VoiceChatPage;
