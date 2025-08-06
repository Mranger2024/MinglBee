// app/lobby/page.tsx
"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "@/context/SocketProvider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Video, Users, Mail, Key, ArrowRight } from "lucide-react";

interface RoomJoinData {
    email: string;
    room: string;
}

const LobbyScreen = () => {
    const [email, setEmail] = useState<string>("");
    const [room, setRoom] = useState<string>("");

    const socket = useSocket();
    const router = useRouter();

    const handleSubmitForm = useCallback(
        (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            socket.emit("join-room", { email, room });
        },
        [email, room, socket]
    );

    const handleJoinRoom = useCallback(
        (data: RoomJoinData) => {
            const { room } = data;
            router.push(`/room/${room}`);
        },
        [router]
    );

    useEffect(() => {
        socket.on("join-room", handleJoinRoom);
        return () => {
            socket.off("join-room", handleJoinRoom);
        };
    }, [socket, handleJoinRoom]);

    return (
        <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
            <Card className="w-full max-w-md glass-card backdrop-blur-md border-white/30 shadow-xl">
                <CardHeader className="pb-4">
                    <div className="flex items-center justify-center mb-2">
                        <div className="h-12 w-12 rounded-full bg-gradient-primary flex items-center justify-center shadow-lg">
                            <Video className="h-6 w-6 text-white" />
                        </div>
                        <CardTitle className="text-3xl ml-3 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">VideoMeet</CardTitle>
                    </div>
                    <CardDescription className="text-center text-base">
                        Enter your details to join a video chat room
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmitForm} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="email" className="text-sm font-medium">Email address</Label>
                            <div className="relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <Mail className="h-4 w-4" />
                                </div>
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="pl-10 bg-white/50 backdrop-blur-sm border-input focus:ring-2 focus:ring-primary/50 transition-all duration-300"
                                    required
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="room" className="text-sm font-medium">Room Code</Label>
                            <div className="relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <Key className="h-4 w-4" />
                                </div>
                                <Input
                                    id="room"
                                    placeholder="Enter room code"
                                    value={room}
                                    onChange={(e) => setRoom(e.target.value)}
                                    className="pl-10 bg-white/50 backdrop-blur-sm border-input focus:ring-2 focus:ring-primary/50 transition-all duration-300"
                                    required
                                />
                            </div>
                        </div>
                        <Button 
                            type="submit" 
                            className="w-full bg-gradient-primary hover:shadow-lg transition-all duration-300 floating-button"
                            disabled={!email || !room}
                        >
                            <Users className="mr-2 h-4 w-4" />
                            Join Room
                        </Button>
                        
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-300 dark:border-gray-700"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-4 py-1 bg-white/50 dark:bg-gray-900/50 text-muted-foreground glass-effect rounded-full">or try</span>
                            </div>
                        </div>
                        
                        <Button 
                            type="button" 
                            variant="outline" 
                            className="w-full bg-gradient-secondary text-white border-0 hover:shadow-lg transition-all duration-300 floating-button"
                            onClick={() => router.push('/random')}
                        >
                            <Video className="mr-2 h-4 w-4" />
                            Random Video Chat
                        </Button>
                        
                        <div className="mt-6 text-center">
                            <Button 
                                type="button" 
                                variant="ghost" 
                                className="text-sm text-muted-foreground hover:text-primary transition-colors"
                                onClick={() => router.push('/')}
                            >
                                <ArrowRight className="h-3 w-3 mr-1" />
                                Back to Home
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};

export default LobbyScreen;