import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from './config/database';
import cookieParser from 'cookie-parser';
import authRouter from './api/auth';
import usersRouter from './api/users';
import { initializeSocket } from './services/socketService';
import chatsRouter from './api/chats';
import repositoriesRouter from './api/repositories';
import dashboardRouter from './api/dashboard';
import aiRouter from './api/ai';
import exportsRouter from './api/exports';
import notificationsRouter from './api/notifications';
import filesRouter from './api/files';
import { startDocWorker } from './workers/docWorker';
import { fileCleanupService } from './services/fileCleanupService';
import { malwareScanService } from './services/malwareScanService';
import { requireAuth } from './middleware/auth';

// Load environment variables from parent directory
dotenv.config({ path: '../.env' });

const app = express();
const server = createServer(app);
const PORT = process.env.PORT ?? 3001;

// Initialize Socket.IO
const io = initializeSocket(server);

// Middleware
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3002',
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Routes
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'SmartDocs AI Backend is running' });
});

// API Routes (we'll add these back once types are fixed)
app.use('/api/repositories', requireAuth, repositoriesRouter);
app.use('/api/chats', requireAuth, chatsRouter);
app.use('/api/dashboard', requireAuth, dashboardRouter);
app.use('/api/ai', aiRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/exports', exportsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/files', requireAuth, filesRouter);

// Serve uploaded files (avatars) statically
import path from 'path';
app.use(
  '/static/uploads',
  express.static(path.resolve(process.cwd(), '../user-uploads'))
);

// Temporary simplified API endpoints for testing
// app.get('/api/repositories', async (req, res) => {
//   try {
//     // We'll add actual implementation later
//     res.json({
//       success: true,
//       data: [
//         {
//           id: '1',
//           name: 'Project Alpha',
//           description: 'Main project repository',
//           type: 'github',
//           language: 'TypeScript',
//           isActive: true,
//           createdAt: new Date(),
//           updatedAt: new Date(),
//         },
//         {
//           id: '2',
//           name: 'Project Beta',
//           description: 'Secondary project',
//           type: 'github',
//           language: 'Python',
//           isActive: true,
//           createdAt: new Date(),
//           updatedAt: new Date(),
//         },
//       ],
//     });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ success: false, error: 'Failed to fetch repositories' });
//   }
// });

app.get('/api/chats', async (req, res) => {
  try {
    // We'll add actual implementation later
    res.json({
      success: true,
      data: [],
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch chats' });
  }
});

app.post('/api/chats', async (req, res) => {
  try {
    const { title, repositoryId } = req.body;
    // We'll add actual implementation later
    res.status(201).json({
      success: true,
      data: {
        id: 'temp-' + Date.now(),
        title: title || 'New Chat',
        repositoryId,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        messages: [],
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create chat' });
  }
});

// Error handling middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error(err.stack);
    res.status(500).json({ success: false, error: 'Something went wrong!' });
  }
);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🔄 Shutting down gracefully...');
  await disconnectDatabase();
  process.exit(0);
});

// Start server
async function startServer() {
  try {
    await connectDatabase();

    server.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
      console.log(`📡 WebSocket server initialized`);
      console.log(
        `🌐 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3002'}`
      );
    });

    // Start background worker for pending documentation
    startDocWorker();

    // Initialize file services
    fileCleanupService.init();

    // Scan any pending files on startup
    malwareScanService.scanAllPendingFiles();
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
