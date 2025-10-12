import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from './utils';

interface SocketMessage {
  chatId: string;
  message: {
    id: string;
    chatId: string;
    content: string;
    role: 'USER' | 'ASSISTANT' | 'SYSTEM';
    createdAt: string;
  };
}

interface TypingEventData {
  chatId: string;
  userId: string;
  isTyping: boolean;
}

class SocketManager {
  private socket: Socket | null = null;
  private url: string;

  constructor(url: string = API_BASE_URL) {
    this.url = url.replace('/api', ''); // Remove /api for socket connection
  }

  connect(): Socket {
    if (!this.socket) {
      this.socket = io(this.url, {
        autoConnect: false,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
        timeout: 20000,
      });

      this.socket.on('connect', () => {
        console.log('🔌 Connected to server');

        // Authenticate with the server for notifications
        const token = localStorage.getItem('auth_token');
        if (token) {
          console.log(
            `🔐 Authenticating with token (first 20 chars): ${token.substring(0, 20)}...`
          );
          console.log(`Token length: ${token.length}`);
          this.authenticate(token);
        } else {
          console.log('❌ No auth token found in localStorage');
        }
      });

      this.socket.on('disconnect', () => {
        console.log('🔌 Disconnected from server');
      });

      this.socket.on('connect_error', (error) => {
        console.error('❌ Connection error:', error);
      });

      this.socket.on(
        'authenticated',
        (data: { success: boolean; error?: string }) => {
          if (data.success) {
            console.log('🔐 Socket authenticated successfully');
          } else {
            console.error('❌ Socket authentication failed:', data.error);
          }
        }
      );
    }

    if (!this.socket.connected) {
      this.socket.connect();
    }

    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  // Chat-specific methods
  joinChat(chatId: string): void {
    if (this.socket) {
      this.socket.emit('join-chat', chatId);
    }
  }

  leaveChat(chatId: string): void {
    if (this.socket) {
      this.socket.emit('leave-chat', chatId);
    }
  }

  sendMessage(
    chatId: string,
    content: string,
    role: 'USER' | 'ASSISTANT' = 'USER',
    scope?: { all?: boolean; docId?: string }
  ): void {
    if (this.socket) {
      this.socket.emit('send-message', { chatId, content, role, scope });
    }
  }

  onNewMessage(callback: (data: SocketMessage) => void): void {
    if (this.socket) {
      this.socket.on('new-message', callback);
    }
  }

  onChatCreated(callback: (chat: any) => void): void {
    if (this.socket) {
      this.socket.on('chat-created', callback);
    }
  }

  onUserTyping(callback: (data: TypingEventData) => void): void {
    if (this.socket) {
      this.socket.on('user-typing', callback);
    }
  }

  sendTyping(chatId: string, isTyping: boolean): void {
    if (this.socket) {
      this.socket.emit('typing', { chatId, isTyping });
    }
  }

  // Authentication method
  authenticate(token: string): void {
    if (this.socket) {
      // Basic token validation before sending
      try {
        // Check if token looks like a JWT (3 parts separated by dots)
        const parts = token.split('.');
        if (parts.length !== 3) {
          console.error(
            '❌ Token does not have 3 parts (not a valid JWT format)'
          );
          return;
        }

        // Try to decode the payload (just for debugging, don't verify signature here)
        const payload = JSON.parse(atob(parts[1]));
        console.log('🔍 Token payload:', payload);
        console.log(
          '🔍 Token expires at:',
          new Date(payload.exp * 1000).toISOString()
        );
        console.log(
          '🔍 Token issued at:',
          new Date(payload.iat * 1000).toISOString()
        );
        console.log('🔍 Current time:', new Date().toISOString());

        if (payload.exp && payload.exp * 1000 < Date.now()) {
          console.error('❌ Token is expired, attempting to refresh...');
          this.refreshTokenAndRetry();
          return;
        }
      } catch (err) {
        console.error('❌ Error decoding token:', err);
        return;
      }

      this.socket.emit('authenticate', token);
    }
  }

  // Notification methods
  onNotification(callback: (data: any) => void): void {
    if (this.socket) {
      this.socket.on('notification', callback);
    }
  }

  // Try to refresh the token and authenticate again
  private async refreshTokenAndRetry(): Promise<void> {
    try {
      const { authApi } = await import('./api');
      const response = await authApi.refresh();

      if (response.data.success) {
        const newToken = response.data.data.accessToken;
        localStorage.setItem('auth_token', newToken);
        console.log(
          '✅ Token refreshed successfully, retrying authentication...'
        );

        // Retry authentication with new token
        this.authenticate(newToken);
      } else {
        console.error('❌ Token refresh failed');
        localStorage.removeItem('auth_token');
      }
    } catch (error) {
      console.error('❌ Token refresh failed:', error);
      localStorage.removeItem('auth_token');

      // Redirect to login if refresh fails
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
  }

  offAllListeners(): void {
    if (this.socket) {
      this.socket.off('new-message');
      this.socket.off('user-typing');
      this.socket.off('chat-created');
      this.socket.off('notification');
      this.socket.off('authenticated');
    }
  }
}

export const socketManager = new SocketManager();
export default socketManager;
