"use client";
import React, { createContext, useMemo, useContext, ReactNode } from "react";
import { Socket, io } from "socket.io-client";

interface SocketProviderProps {
  children: ReactNode;
}

// Create context with proper typing, null as default value
const SocketContext = createContext<Socket | null>(null);

export const useSocket = (): Socket => {
  const socket = useContext(SocketContext);
  if (!socket) {
    throw new Error("useSocket must be used within a SocketProvider");
  }
  return socket;
};

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const socket = useMemo(() => {
    // Use environment variable if available, otherwise fallback to localhost for development
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";
    console.log(`Connecting to socket server at: ${socketUrl}`);
    
    return io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });
  }, []);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};