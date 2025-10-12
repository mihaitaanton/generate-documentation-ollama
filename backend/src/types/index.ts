export interface Repository {
  id: string;
  name: string;
  description?: string;
  url?: string;
  type: string;
  language?: string;
  size?: number;
  lastSync?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Chat {
  id: string;
  title?: string;
  repositoryId?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  repository?: Repository;
  messages?: Message[];
}

// --- Auth Types ---
export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequestUser {
  id: string;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedRequestUser;
      sessionId?: string;
    }
  }
}

export interface Message {
  id: string;
  chatId: string;
  content: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  createdAt: Date;
}

export interface CreateChatRequest {
  title?: string;
  repositoryId?: string;
}

export interface CreateMessageRequest {
  content: string;
  role?: 'USER' | 'ASSISTANT' | 'SYSTEM';
}

export interface SocketMessage {
  chatId: string;
  message: Message;
}

export interface SearchRepositoriesQuery {
  search?: string;
  language?: string;
  type?: string;
}
