import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { socketManager } from '@/lib/socket';

interface UseSocketReturn {
  socket: Socket | null;
  connected: boolean;
  connect: () => void;
  disconnect: () => void;
}

export function useSocket(): UseSocketReturn {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const connect = () => {
    if (!socketRef.current) {
      socketRef.current = socketManager.connect();

      socketRef.current.on('connect', () => {
        console.log('🔌 Socket connected, authenticating...');
        // Authenticate with the server for notifications
        const token = localStorage.getItem('auth_token');
        if (token && socketRef.current) {
          console.log(
            `🔐 Sending token for authentication (first 20 chars): ${token.substring(0, 20)}...`
          );
          socketRef.current.emit('authenticate', token);
        } else {
          console.log('❌ No token available for authentication');
        }
        setConnected(true);
      });

      socketRef.current.on('disconnect', () => {
        console.log('🔌 Socket disconnected');
        setConnected(false);
      });

      socketRef.current.on(
        'authenticated',
        (data: { success: boolean; error?: string }) => {
          if (data.success) {
            console.log(
              '🔐 Socket authenticated successfully for notifications'
            );
          } else {
            console.error('❌ Socket authentication failed:', data.error);
          }
        }
      );

      // Background doc processing events (optional listeners can subscribe)
      socketRef.current.on('docs:picked', (data) => {
        // no-op default; components can add their own listeners via useSocketEvent
      });
      socketRef.current.on('docs:status', (data) => {
        // no-op default
      });
    }
  };

  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.off('authenticated');
      socketRef.current.disconnect();
      socketRef.current = null;
      setConnected(false);
    }
  };

  useEffect(() => {
    // Auto-connect on mount if we have a token
    const token = localStorage.getItem('auth_token');
    if (token && !socketRef.current) {
      console.log('🔌 Auto-connecting socket with auth token');
      connect();
    }

    return () => {
      disconnect();
    };
  }, []);

  return {
    socket: socketRef.current,
    connected,
    connect,
    disconnect,
  };
}

// Hook for listening to specific events
export function useSocketEvent<T = any>(
  eventName: string,
  handler: (data: T) => void
) {
  const { socket } = useSocket();

  useEffect(() => {
    if (socket) {
      socket.on(eventName, handler);

      return () => {
        socket.off(eventName, handler);
      };
    }
  }, [socket, eventName, handler]);
}

export default useSocket;
