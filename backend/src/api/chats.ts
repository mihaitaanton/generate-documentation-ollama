import { Router, Request, Response } from 'express';
import { prisma } from '../config/database';
import { CreateChatRequest, CreateMessageRequest } from '../types';
import { getIO } from '../services/socketService';
import { asyncHandler } from './requestHandler';

const router = Router();

// GET /api/chats - List all chats
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const chats = await prisma.chat.findMany({
      where: { isActive: true },
      include: {
        repository: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1, // Only latest message for preview
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return res.json({
      success: true,
      data: chats,
    });
  })
);

// POST /api/chats - Create a new chat
router.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const { title, repositoryId }: CreateChatRequest = req.body;

    let repositoryName: string | undefined;
    let computedTitle: string | undefined;
    if (repositoryId) {
      const repository = await prisma.repository.findUnique({
        where: { id: repositoryId },
      });

      if (!repository) {
        return res.status(400).json({
          success: false,
          error: 'Repository not found',
        });
      }
      repositoryName = repository.name;
      const count = await prisma.chat.count({
        where: { repositoryId, isActive: true },
      });
      computedTitle = `${repository.name} - Chat #${count + 1}`;
    }

    const chat = await prisma.chat.create({
      data: {
        title: computedTitle || title || 'New Chat',
        ...(repositoryId && { repositoryId }),
      },
      include: {
        repository: true,
        messages: true,
      },
    });

    // Broadcast chat-created to all clients
    try {
      const io = getIO();
      io.emit('chat-created', chat);
    } catch (e) {
      // ignore socket errors
    }

    return res.status(201).json({
      success: true,
      data: chat,
    });
  })
);

// GET /api/chats/:id - Get a specific chat with all messages
router.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Chat ID is required',
      });
    }

    const chat = await prisma.chat.findFirst({
      where: { id, isActive: true },
      include: {
        repository: true,
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        error: 'Chat not found',
      });
    }

    return res.json({
      success: true,
      data: chat,
    });
  })
);

// POST /api/chats/:id/messages - Add a message to a chat
router.post(
  '/:id/messages',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Chat ID is required',
      });
    }
    const { content, role = 'USER' }: CreateMessageRequest = req.body;

    // Validate chat exists
    const chat = await prisma.chat.findUnique({
      where: { id },
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        error: 'Chat not found',
      });
    }

    // Create the message
    const message = await prisma.message.create({
      data: {
        chatId: id,
        content,
        role,
      },
    });

    // Update chat's updatedAt timestamp
    await prisma.chat.update({
      where: { id },
      data: { updatedAt: new Date() },
    });

    // Broadcast the new message via Socket.IO
    const io = getIO();
    io.to(`chat-${id}`).emit('new-message', {
      chatId: id,
      message,
    });

    return res.status(201).json({
      success: true,
      data: message,
    });
  })
);

// DELETE /api/chats/:id - Delete a chat
router.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Chat ID is required',
      });
    }

    // Check if chat exists
    const chat = await prisma.chat.findUnique({
      where: { id },
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        error: 'Chat not found',
      });
    }

    // Soft delete by setting isActive to false
    await prisma.chat.update({
      where: { id },
      data: { isActive: false },
    });

    return res.json({
      success: true,
      message: 'Chat deleted successfully',
    });
  })
);

export default router;
