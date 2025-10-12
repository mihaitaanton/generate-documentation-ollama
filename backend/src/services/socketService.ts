import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { prisma } from '../config/database';
import { SocketMessage } from '../types';
import path from 'path';
import fs from 'fs';
import { fileService } from './fileService';
import { isIgnoredDirectoryName, isIgnoredFileName } from '../config/ignore';
import { ollamaService } from './ai/ollamaService';
import { buildChatQAPrompt } from './ai/prompts';
import jwt from 'jsonwebtoken';

let io: SocketIOServer;

export function initializeSocket(server: HTTPServer): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3002',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.id}`);

    let userId: string | null = null;

    // Handle authentication
    socket.on('authenticate', (token: string) => {
      try {
        console.log(`🔐 Attempting to authenticate socket ${socket.id}`);
        console.log(
          `Token received (first 20 chars): ${token?.substring(0, 20)}...`
        );
        console.log(`Token type: ${typeof token}`);
        console.log(`Token length: ${token?.length}`);

        if (!token || typeof token !== 'string') {
          throw new Error('No token provided or invalid token type');
        }

        const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
        console.log(`Using JWT_SECRET: ${JWT_SECRET}`);

        const decoded = jwt.verify(token, JWT_SECRET) as any;
        userId = decoded.sub;

        // Join user-specific room for notifications
        socket.join(`user-${userId}`);
        console.log(`🔐 User ${socket.id} authenticated as ${userId}`);

        socket.emit('authenticated', { success: true });
      } catch (error) {
        console.error('Socket authentication failed:', error);
        console.error(
          'Error name:',
          error instanceof Error ? error.name : 'Unknown'
        );
        console.error(
          'Error message:',
          error instanceof Error ? error.message : 'Unknown'
        );

        socket.emit('authenticated', {
          success: false,
          error: error instanceof Error ? error.message : 'Invalid token',
        });
      }
    });

    // Join a chat room
    socket.on('join-chat', (chatId: string) => {
      socket.join(`chat-${chatId}`);
      console.log(`📝 User ${socket.id} joined chat-${chatId}`);
    });

    // Leave a chat room
    socket.on('leave-chat', (chatId: string) => {
      socket.leave(`chat-${chatId}`);
      console.log(`📤 User ${socket.id} left chat-${chatId}`);
    });

    // Join a repository room for scan updates
    socket.on('join-repository', (repositoryId: string) => {
      socket.join(`repository-${repositoryId}`);
      console.log(`📁 User ${socket.id} joined repository-${repositoryId}`);
    });

    // Leave a repository room
    socket.on('leave-repository', (repositoryId: string) => {
      socket.leave(`repository-${repositoryId}`);
      console.log(`📁 User ${socket.id} left repository-${repositoryId}`);
    });

    // Handle new message
    socket.on(
      'send-message',
      async (data: {
        chatId: string;
        content: string;
        role?: 'USER' | 'ASSISTANT';
        scope?: { all?: boolean; docId?: string };
      }) => {
        try {
          const { chatId, content, role = 'USER', scope } = data;

          // Save message to database
          const message = await prisma.message.create({
            data: {
              chatId,
              content,
              role,
            },
          });

          // Update chat timestamp
          await prisma.chat.update({
            where: { id: chatId },
            data: { updatedAt: new Date() },
          });

          // Broadcast message to all users in the chat
          const socketMessage: SocketMessage = {
            chatId,
            message: {
              id: message.id,
              chatId: message.chatId,
              content: message.content,
              role: message.role as 'USER' | 'ASSISTANT' | 'SYSTEM',
              createdAt: message.createdAt,
            },
          };

          io.to(`chat-${chatId}`).emit('new-message', socketMessage);

          console.log(
            `💬 Message sent to chat-${chatId}: ${content.substring(0, 50)}...`
          );

          // If the message is from user, generate AI reply constrained by scope
          if (role === 'USER') {
            try {
              // Notify clients that AI is "typing"
              io.to(`chat-${chatId}`).emit('user-typing', {
                chatId,
                userId: 'assistant',
                isTyping: true,
              });

              const chat = await prisma.chat.findUnique({
                where: { id: chatId },
                include: { repository: true },
              });
              const repo = chat?.repository;
              const repoName = repo?.name || 'Repository';
              const repoId = repo?.id;

              let context = '';
              let scopeDesc = '';

              if (repoId) {
                const extractPath = fileService.getExtractPath(repoId);
                const docs = await prisma.documentation.findMany({
                  where: { repositoryId: repoId },
                  orderBy: { updatedAt: 'desc' },
                  take: 25,
                });

                if (scope?.docId) {
                  // Context from a single documentation record OR file snippet if available
                  const doc = docs.find((d) => d.id === scope.docId);
                  if (doc) {
                    context = `# Documentation (${doc.type})\n\n${doc.content}`;
                    scopeDesc = `documentation ${doc.type}`;
                  } else {
                    context = '(selected document not found)';
                    scopeDesc = 'selected document (missing)';
                  }

                  // Heuristic: if user mentions another doc type that's not selected, guide them
                  const lowerQ = content.toLowerCase();
                  const mentioned = docs.find(
                    (d) =>
                      d.id !== doc?.id &&
                      lowerQ.includes((d.type || '').toLowerCase())
                  );
                  if (mentioned) {
                    const guidance = `It looks like you're asking about "${mentioned.type}", but the chat is scoped to "${doc?.type}". Please select "${mentioned.type}" or choose "All Documents" in the dropdown, then ask again.`;
                    const guideMsg = await prisma.message.create({
                      data: { chatId, content: guidance, role: 'ASSISTANT' },
                    });
                    const guideSocketMessage: SocketMessage = {
                      chatId,
                      message: {
                        id: guideMsg.id,
                        chatId: guideMsg.chatId,
                        content: guideMsg.content,
                        role: 'ASSISTANT',
                        createdAt: guideMsg.createdAt,
                      },
                    };
                    io.to(`chat-${chatId}`).emit(
                      'new-message',
                      guideSocketMessage
                    );
                    return; // Do not generate a potentially off-scope answer
                  }
                } else if (scope?.all) {
                  // Aggregate docs for the repo
                  context = docs
                    .map((d) => `# Doc: ${d.type}\n\n${d.content}`)
                    .join('\n\n---\n\n');
                  scopeDesc = 'all documentation';
                } else {
                  // Default minimal context (filenames/snippets)
                  try {
                    const files: string[] = [];
                    const pendingDirs: string[] = [extractPath];
                    while (pendingDirs.length) {
                      const currentDir = pendingDirs.pop()!;
                      const entries = await fs.promises.readdir(currentDir, {
                        withFileTypes: true,
                      });
                      for (const entry of entries) {
                        const fullPath = path.join(currentDir, entry.name);
                        if (entry.isDirectory()) {
                          if (!isIgnoredDirectoryName(entry.name)) {
                            pendingDirs.push(fullPath);
                          }
                        } else {
                          if (
                            !isIgnoredFileName(entry.name) &&
                            /\.(js|ts|jsx|tsx|md)$/.test(entry.name)
                          ) {
                            files.push(fullPath);
                          }
                        }
                      }
                    }
                    const limited = files.slice(0, 30);
                    const parts: string[] = [];
                    for (const filePath of limited) {
                      try {
                        const text = await fs.promises.readFile(
                          filePath,
                          'utf-8'
                        );
                        const head = text.split('\n').slice(0, 60).join('\n');
                        parts.push(
                          `// File: ${path.relative(extractPath, filePath)}\n${head}`
                        );
                      } catch {}
                    }
                    context = parts.join('\n\n---\n\n');
                  } catch {}
                  scopeDesc = 'repository summary';
                }

                const prompt = buildChatQAPrompt(
                  repoName,
                  content,
                  context,
                  scopeDesc
                );
                const aiText = await ollamaService.generate(prompt);

                // If user referenced another document not in scope, append guidance
                let finalAiText = aiText;
                if (!scope?.all && !scope?.docId) {
                  finalAiText +=
                    '\n\nNote: You can scope the chat to a specific document via the dropdown, or choose "All Documents" to broaden context.';
                }

                const aiMessage = await prisma.message.create({
                  data: { chatId, content: finalAiText, role: 'ASSISTANT' },
                });
                const aiSocketMessage: SocketMessage = {
                  chatId,
                  message: {
                    id: aiMessage.id,
                    chatId: aiMessage.chatId,
                    content: aiMessage.content,
                    role: 'ASSISTANT',
                    createdAt: aiMessage.createdAt,
                  },
                };
                io.to(`chat-${chatId}`).emit('new-message', aiSocketMessage);

                // Turn off typing indicator
                io.to(`chat-${chatId}`).emit('user-typing', {
                  chatId,
                  userId: 'assistant',
                  isTyping: false,
                });
              }
            } catch (err) {
              console.error('AI reply generation failed', err);
              // Ensure typing indicator is cleared on error
              io.to(`chat-${chatId}`).emit('user-typing', {
                chatId,
                userId: 'assistant',
                isTyping: false,
              });
            }
          }
        } catch (error) {
          console.error('Error saving message:', error);
          socket.emit('error', { message: 'Failed to send message' });
        }
      }
    );

    // Handle typing indicator
    socket.on('typing', (data: { chatId: string; isTyping: boolean }) => {
      socket.to(`chat-${data.chatId}`).emit('user-typing', {
        chatId: data.chatId,
        userId: socket.id,
        isTyping: data.isTyping,
      });
    });

    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.id}`);
      if (userId) {
        socket.leave(`user-${userId}`);
      }
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
}

export function getSocketInstance(): SocketIOServer | null {
  return io || null;
}
