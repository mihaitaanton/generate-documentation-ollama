# SmartDocs AI Frontend

A modern AI-powered documentation automation platform built with Next.js 14, TypeScript, and shadcn/ui.

## 🚀 Features

- **Modern UI**: Built with shadcn/ui components and Tailwind CSS
- **Dark/Light Theme**: Complete theme switching with `next-themes`
- **Dashboard**: Comprehensive dashboard with stats and activity tracking
- **Chat Interface**: Real-time chat interface for AI interactions
- **Repository Management**: Upload and manage code repositories
- **Documentation Generation**: AI-powered documentation creation
- **Real-time Features**: Socket.io integration for live updates
- **State Management**: Zustand for global state management
- **Type Safety**: Full TypeScript support with strict configuration

## 🛠 Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS v3
- **UI Components**: shadcn/ui (Radix UI primitives)
- **State Management**: Zustand with persistence
- **Real-time**: Socket.io-client
- **HTTP Client**: Axios with interceptors
- **Form Handling**: React Hook Form + Zod validation
- **Icons**: Lucide React
- **Theme**: next-themes for dark/light mode

## 📦 Dependencies

### Core Dependencies

- Next.js 15.3.4
- React 19
- TypeScript 5
- Tailwind CSS 3.4.17

### UI & Components

- @radix-ui/\* (All primitive components)
- lucide-react (Icons)
- class-variance-authority (Component variants)
- tailwindcss-animate (Animations)

### Forms & Validation

- react-hook-form
- @hookform/resolvers
- zod

### State & Data

- zustand (State management)
- axios (HTTP client)
- socket.io-client (Real-time)

### Charts & Visualization

- recharts (Charts and graphs)

## 🏗 Project Structure

```
frontend/
├── app/                          # Next.js 14 App Router
│   ├── (dashboard)/             # Dashboard route group
│   │   ├── chat/               # Chat interface
│   │   ├── repositories/       # Repository management
│   │   └── documentation/      # Documentation viewer
│   ├── globals.css             # Global styles with theme
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Main dashboard page
├── components/                  # React components
│   ├── ui/                     # shadcn/ui components (49 components)
│   ├── chat/                   # Chat-specific components
│   ├── repository/             # Repository components
│   ├── documentation/          # Documentation components
│   ├── main-header.tsx         # Main navigation header
│   └── theme-provider.tsx      # Theme context provider
├── lib/                        # Utilities and configurations
│   ├── api.ts                  # Axios configuration
│   ├── socket.ts               # Socket.io manager
│   ├── store.ts                # Zustand store
│   └── utils.ts                # Utility functions
├── hooks/                      # Custom React hooks
│   ├── useApi.ts              # API hooks
│   ├── useSocket.ts           # Socket hooks
│   ├── use-mobile.tsx         # Mobile detection
│   └── use-toast.ts           # Toast notifications
└── styles/                     # Additional styles
    └── globals.css             # Global CSS imports
```

## 🎨 Theme System

The application supports both light and dark themes with custom SmartDocs AI branding:

### CSS Variables

- `--smartdocs-background`: Main background color
- `--smartdocs-foreground`: Main text color
- `--smartdocs-border`: Border color
- `--smartdocs-primary`: Primary brand color

### Theme Colors

- **Light Mode**: Blue-based palette with gray backgrounds
- **Dark Mode**: Dark blue/gray palette with blue accents

## 🔧 Development

### Start Development Server

```bash
npm run dev
```

### Build for Production

```bash
npm run build
```

### Run Linting

```bash
npm run lint
npm run lint:fix
```

### Format Code

```bash
npm run format
npm run format:check
```

## 📱 Available Routes

- `/` - Main dashboard with stats and quick actions
- `/chat` - AI chat interface for documentation queries
- `/repositories` - Repository management and upload
- `/documentation` - Generated documentation viewer

## 🔌 Integration Points

### Backend API

- Configured to connect to backend at `http://localhost:3001`
- JWT authentication with automatic token handling
- Request/response interceptors for error handling

### Socket.io

- Real-time chat messages
- Live documentation generation status
- Repository processing updates

### State Management

- User authentication state
- Theme preferences
- UI state (sidebar, modals, etc.)
- Persistent storage for user preferences

## 🎯 Key Features

### Dashboard

- Repository statistics
- Document generation metrics
- Recent activity feed
- Quick action buttons

### Chat Interface

- Real-time messaging with AI
- File attachment support
- Message history
- Typing indicators

### Repository Management

- GitHub/Bitbucket integration
- Local file upload
- Repository analysis
- Documentation generation

### Documentation Viewer

- Multiple format support (Markdown, PDF, Google Docs)
- Export functionality
- Sharing capabilities
- Version history

## 🚧 Next Steps

1. **Backend Integration**: Connect all API endpoints
2. **Authentication**: Implement JWT authentication flow
3. **File Upload**: Add file upload functionality
4. **Real-time Features**: Complete Socket.io integration
5. **Testing**: Add unit and integration tests
6. **Deployment**: Set up CI/CD pipeline

## 🛡 Type Safety

The project uses strict TypeScript configuration with:

- Strict type checking
- No implicit any
- Proper interface definitions for all API responses
- Type guards for runtime validation

## 📋 Components Available

The project includes all 49 shadcn/ui components:

- Form components (Input, Textarea, Select, etc.)
- Navigation (MenuBar, NavigationMenu, Breadcrumb)
- Feedback (Toast, Alert, Progress, Skeleton)
- Overlay (Dialog, Popover, Tooltip, HoverCard)
- Data Display (Table, Card, Avatar, Badge)
- Layout (Separator, Sidebar, Resizable)
- And many more...

## 🔄 State Management

Using Zustand with:

- Persistence for user preferences
- DevTools integration for debugging
- Type-safe store definitions
- Middleware for logging and persistence

---

Built with ❤️ for SmartDocs AI
