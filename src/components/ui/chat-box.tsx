"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Send } from 'lucide-react';

interface Message {
  id: string;
  sender: string;
  text: string;
  timestamp: Date;
}

interface ChatBoxProps {
  socket: any;
  roomId: string | undefined;
  userId: string | undefined;
  userName?: string;
  remoteSocketId?: string | null;
}

// Create a global store for messages and unread counts
const messageStore: Record<string, Message[]> = {};
let globalUnreadCount: Record<string, number> = {};

// Debug function to check notification status
const logNotificationStatus = () => {
  console.log('Current unread counts:', globalUnreadCount);
  const badges = document.querySelectorAll('#chat-notification-badge');
  console.log(`Found ${badges.length} notification badges in DOM`);
};

// Function to update notification badges
const updateNotificationBadges = (roomId: string, count: number) => {
  // Use a more reliable approach with direct DOM manipulation
  setTimeout(() => {
    try {
      // Update all notification badges for this room
      const badges = document.querySelectorAll('#chat-notification-badge');
      
      if (badges.length === 0) {
        console.log('No notification badges found in DOM');
        return;
      }
      
      badges.forEach(badge => {
        const badgeElement = badge as HTMLElement;
        
        if (count > 0) {
          badge.textContent = count > 9 ? '9+' : count.toString();
          badgeElement.style.display = 'flex';
          badgeElement.style.backgroundColor = '#ef4444'; // Red-500
          badgeElement.style.color = 'white';
          badgeElement.style.fontWeight = 'bold';
        } else {
          badgeElement.style.display = 'none';
        }
      });
      
      console.log(`Updated ${badges.length} notification badges with count: ${count}`);
    } catch (error) {
      console.error('Error updating notification badges:', error);
    }
  }, 200); // Increased delay to ensure DOM is ready
};

// Create a custom event for chat notifications
export const chatEvents = {
  newMessage: new Event('chat-new-message'),
  readMessages: new Event('chat-read-messages')
};

export function ChatBox({ socket, roomId, userId, userName = 'You', remoteSocketId }: ChatBoxProps) {
  // Use the roomId as the key for this chat's messages
  const chatKey = roomId || 'default';
  
  // Initialize the message store for this room if it doesn't exist
  if (!messageStore[chatKey]) {
    messageStore[chatKey] = [];
  }
  if (globalUnreadCount[chatKey] === undefined) {
    globalUnreadCount[chatKey] = 0;
  }

  const [messages, setMessages] = useState<Message[]>(messageStore[chatKey]);
  const [newMessage, setNewMessage] = useState('');
  const [unreadCount, setUnreadCount] = useState(globalUnreadCount[chatKey]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isVisible = useRef(true);

  // Track visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      isVisible.current = document.visibilityState === 'visible';
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Reset unread count when chat is opened
  useEffect(() => {
    const resetUnreadCount = () => {
      if (document.visibilityState === 'visible') {
        globalUnreadCount[chatKey] = 0;
        setUnreadCount(0);
        
        // Update notification badges
        updateNotificationBadges(chatKey, 0);
      }
    };
    
    // Reset on focus and on component mount
    resetUnreadCount();
    
    const handleFocus = () => {
      resetUnreadCount();
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [chatKey]);

  // Request notification permission and initialize badges on component mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    
    // Initialize badge with current unread count
    if (globalUnreadCount[chatKey] > 0) {
      updateNotificationBadges(chatKey, globalUnreadCount[chatKey]);
    }
    
    // Set up a periodic check for notification badges
    const checkInterval = setInterval(() => {
      if (globalUnreadCount[chatKey] > 0) {
        updateNotificationBadges(chatKey, globalUnreadCount[chatKey]);
      }
    }, 2000);
    
    return () => clearInterval(checkInterval);
  }, [chatKey]);

  useEffect(() => {
    if (!socket) return;

    const handleChatMessage = (data: { sender: string, text: string, senderId: string }) => {
      // Only add the message if it's from someone else (not the current user)
      // This prevents duplicate messages since we already add our own messages when sending
      if (data.senderId !== userId) {
        const newMsg: Message = {
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          sender: 'Partner', // Always use 'Partner' for remote messages
          text: data.text,
          timestamp: new Date()
        };
        
        // Update the global message store
        messageStore[chatKey] = [...messageStore[chatKey], newMsg];
        
        // Update local state
        setMessages(messageStore[chatKey]);
        
        // Always increment unread count for notifications when receiving messages from others
        globalUnreadCount[chatKey] = (globalUnreadCount[chatKey] || 0) + 1;
        setUnreadCount(globalUnreadCount[chatKey]);
        
        // Update notification badges
        updateNotificationBadges(chatKey, globalUnreadCount[chatKey]);
        logNotificationStatus(); // Debug log
        
        // Send notification if the chat isn't visible
        if (!isVisible.current && "Notification" in window && Notification.permission === "granted") {
          new Notification("New message from Partner", { body: data.text });
        }
        
        // Force another update after a delay to handle race conditions
        setTimeout(() => {
          updateNotificationBadges(chatKey, globalUnreadCount[chatKey]);
        }, 500);
      }
    };

    socket.on('chat-message', handleChatMessage);

    return () => {
      socket.off('chat-message', handleChatMessage);
    };
  }, [socket, userId, userName]);

  useEffect(() => {
    scrollToBottom();
    
    // Reset unread count when messages are viewed
    if (document.visibilityState === 'visible') {
      globalUnreadCount[chatKey] = 0;
      setUnreadCount(0);
      
      // Update notification badges
      updateNotificationBadges(chatKey, 0);
    }
  }, [messages, chatKey]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !socket || !roomId || !userId) return;
    
    const messageData = {
      room: roomId,
      sender: userName,
      senderId: userId,
      text: newMessage,
      to: remoteSocketId
    };
    
    // Add the message to the sender's own message list
    const newMsg: Message = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      sender: 'You', // Always use 'You' for the current user's messages
      text: newMessage,
      timestamp: new Date()
    };
    
    // Update global message store
    messageStore[chatKey] = [...messageStore[chatKey], newMsg];
    
    // Update local state
    setMessages(messageStore[chatKey]);
    
    // Send the message to the other user
    socket.emit('send-message', messageData);
    
    setNewMessage('');
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Clear unread count when this chat instance is opened/focused
  useEffect(() => {
    const clearUnreadOnFocus = () => {
      if (document.visibilityState === 'visible') {
        globalUnreadCount[chatKey] = 0;
        setUnreadCount(0);
        updateNotificationBadges(chatKey, 0);
      }
    };
    
    clearUnreadOnFocus();
    window.addEventListener('focus', clearUnreadOnFocus);
    return () => window.removeEventListener('focus', clearUnreadOnFocus);
  }, [chatKey]);

  return (
    <div className="h-full glass-card backdrop-blur-md border-white/30 shadow-xl rounded-xl flex flex-col overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-500/80 to-purple-600/80 p-3 text-white">
        <div className="flex justify-between items-center">
          <h3 className="font-medium">Chat</h3>
          {unreadCount > 0 && (
            <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-1 inline-flex items-center justify-center">
              {unreadCount} new
            </span>
          )}
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-3 bg-black/10">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-white/50 text-sm">
            No messages yet
          </div>
        ) : (
          messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`mb-2 max-w-[80%] ${msg.sender === 'You' ? 'ml-auto' : 'mr-auto'}`}
            >
              <div 
                className={`rounded-lg p-2 ${
                  msg.sender === 'You' 
                    ? 'bg-gradient-to-r from-indigo-500/80 to-purple-600/80 text-white' 
                    : 'bg-white/20 backdrop-blur-sm text-white'
                }`}
              >
                <p className="text-sm">{msg.text}</p>
              </div>
              <div className={`flex items-center mt-1 text-xs text-white/60 ${msg.sender === 'You' ? 'justify-end' : 'justify-start'}`}>
                <span className="font-medium mr-1">{msg.sender}</span>
                <span>{formatTime(msg.timestamp)}</span>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <form onSubmit={handleSendMessage} className="p-2 bg-black/20 flex">
        <input
          ref={inputRef}
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 bg-white/10 backdrop-blur-sm text-white rounded-l-md px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <Button 
          type="submit" 
          className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-l-none"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
