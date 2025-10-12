import { useState, useEffect, useCallback, useRef } from 'react';
import { socketManager } from '../lib/socket';
import {
  chatApi,
  repositoryApi,
  type Chat,
  type Message,
  type Repository,
} from '../lib/api';

interface UseChatReturn {
  // Repository data
  repositories: Repository[];
  repositoriesLoading: boolean;
  selectedRepository: Repository | null;
  setSelectedRepository: (repo: Repository | null) => void;

  // Chat data
  chats: Chat[];
  currentChat: Chat | null;
  messages: Message[];
  isConnected: boolean;
  isTyping: boolean;

  // Actions
  createNewChat: (repositoryId?: string) => Promise<Chat | null>;
  sendMessage: (
    content: string,
    scope?: { all?: boolean; docId?: string }
  ) => Promise<void>;
  loadChatById: (chatId: string) => Promise<void>;
  searchRepositories: (query: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
}

export function useChat(): UseChatReturn {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [repositoriesLoading, setRepositoriesLoading] = useState(false);
  const [selectedRepository, setSelectedRepository] =
    useState<Repository | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const currentChatIdRef = useRef<string | null>(null);
  const previousChatIdRef = useRef<string | null>(null);

  // Load repositories on mount
  useEffect(() => {
    loadRepositories();
    loadChats();
  }, []);

  // Initialize socket connection (mount/unmount only)
  useEffect(() => {
    const socket = socketManager.connect();

    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));

    // Handle new messages
    socketManager.onNewMessage((data) => {
      const newMessage = data.message;
      if (
        !currentChatIdRef.current ||
        data.chatId !== currentChatIdRef.current
      ) {
        return;
      }
      setMessages((prev) => [...prev, newMessage]);
      if (newMessage.role === 'ASSISTANT') {
        setIsTyping(false);
      }
    });

    // Handle typing indicators (driven by server)
    socketManager.onUserTyping((data) => {
      if (
        !currentChatIdRef.current ||
        data.chatId !== currentChatIdRef.current
      ) {
        return;
      }
      setIsTyping(data.isTyping);
    });

    // Handle chat created (refresh chats list)
    socketManager.onChatCreated((chat) => {
      // Prepend new chat for immediate UI feedback
      setChats((prev) => [chat, ...prev]);
    });

    return () => {
      socketManager.offAllListeners();
      socketManager.disconnect();
    };
  }, []);

  // Room management is handled by updateRoom + refs below

  // Use a ref-like pattern to leave previous room and join the new one
  const updateRoom = useCallback((chatId?: string | null) => {
    setIsTyping(false);
    const prev = previousChatIdRef.current;
    if (prev && prev !== chatId) {
      socketManager.leaveChat(prev);
    }
    if (chatId) {
      socketManager.joinChat(chatId);
      previousChatIdRef.current = chatId;
    } else {
      previousChatIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    currentChatIdRef.current = currentChat?.id ?? null;
    updateRoom(currentChat?.id);
  }, [currentChat?.id, updateRoom]);

  const loadRepositories = useCallback(async () => {
    try {
      setRepositoriesLoading(true);
      const response = await repositoryApi.getAll();
      if (response.data.success) {
        setRepositories(response.data.data);
      }
    } catch (error) {
      console.error('Error loading repositories:', error);
    } finally {
      setRepositoriesLoading(false);
    }
  }, []);

  const loadChats = useCallback(async () => {
    try {
      const response = await chatApi.getAll();
      if (response.data.success) {
        setChats(response.data.data);
      }
    } catch (error) {
      console.error('Error loading chats:', error);
    }
  }, []);

  const searchRepositories = useCallback(async (query: string) => {
    try {
      setRepositoriesLoading(true);
      const response = await repositoryApi.getAll({ search: query });
      if (response.data.success) {
        setRepositories(response.data.data);
      }
    } catch (error) {
      console.error('Error searching repositories:', error);
    } finally {
      setRepositoriesLoading(false);
    }
  }, []);

  const createNewChat = useCallback(
    async (repositoryId?: string) => {
      try {
        const response = await chatApi.create({
          title: 'New Chat',
          repositoryId,
        });

        if (response.data.success) {
          const newChat = response.data.data;
          setCurrentChat(newChat);
          setMessages([]);
          setChats((prev) => {
            if (prev.find((c) => c.id === newChat.id)) return prev;
            return [newChat, ...prev];
          });

          // Join the new chat room
          socketManager.joinChat(newChat.id);

          // Set the repository if provided
          if (repositoryId) {
            const repo = repositories.find((r) => r.id === repositoryId);
            if (repo) {
              setSelectedRepository(repo);
            }
          }
          return newChat;
        }
      } catch (error) {
        console.error('Error creating new chat:', error);
      }
      return null;
    },
    [repositories]
  );

  const loadChatById = useCallback(async (chatId: string) => {
    try {
      const response = await chatApi.getById(chatId);
      if (response.data.success) {
        const chat = response.data.data;
        setCurrentChat(chat);
        setMessages(chat.messages || []);

        // Set the repository if the chat has one
        if (chat.repository) {
          setSelectedRepository(chat.repository);
        }

        // Join the chat room
        socketManager.joinChat(chatId);
      }
    } catch (error) {
      console.error('Error loading chat:', error);
    }
  }, []);

  const sendMessage = useCallback(
    async (content: string, scope?: { all?: boolean; docId?: string }) => {
      if (!currentChat || !content.trim()) return;

      // Optimistically add the message
      const optimisticMessage: Message = {
        id: `temp-${Date.now()}`,
        chatId: currentChat.id,
        content,
        role: 'USER',
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticMessage]);

      try {
        // Show typing indicator while waiting for AI
        setIsTyping(true);
        socketManager.sendMessage(currentChat.id, content, 'USER', scope);
        // The backend will broadcast the real message, which will be added via onNewMessage
      } catch (error) {
        console.error('Error sending message:', error);
        // Optionally remove the optimistic message or mark as failed
      }
    },
    [currentChat]
  );

  const deleteChat = useCallback(
    async (chatId: string) => {
      try {
        const response = await chatApi.delete(chatId);
        if (response.data.success) {
          // Remove chat from local state
          setChats((prev) => prev.filter((chat) => chat.id !== chatId));

          // If this was the current chat, clear it
          if (currentChat?.id === chatId) {
            setCurrentChat(null);
            setMessages([]);
            socketManager.leaveChat(chatId);
          }

          // Reload chats to ensure sync
          await loadChats();
        }
      } catch (error) {
        console.error('Error deleting chat:', error);
        throw error; // Re-throw so the UI can handle the error
      }
    },
    [currentChat, loadChats]
  );

  return {
    repositories,
    repositoriesLoading,
    selectedRepository,
    setSelectedRepository,
    chats,
    currentChat,
    messages,
    isConnected,
    isTyping,
    createNewChat,
    sendMessage,
    loadChatById,
    searchRepositories,
    deleteChat,
  };
}
