'use client';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Send,
  PlusCircle,
  Settings2,
  Bot,
  User,
  Copy,
  GitFork,
  FileText,
  ChevronsUpDown,
  ChevronRight,
  Search,
  X,
  Clock,
  Database,
  Wifi,
  WifiOff,
  MessageCircle,
  Plus,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import type React from 'react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { useChat } from '@/hooks/useChat';
import { aiApi } from '@/lib/api';
import {
  repositoryApi,
  type Chat,
  type Message,
  type Documentation,
} from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

// Add DocumentItem type at the top
interface DocumentItem {
  id: string;
  repoId: string;
  name: string;
}

// Rename local Message type to ChatMessage to avoid import conflict
interface ChatMessage {
  id: string;
  type: 'user' | 'ai';
  text: string;
  timestamp: string;
  repoContext?: string;
  isCode?: boolean;
  isLoading?: boolean;
}

// Sample data
const repositories = [
  { id: 'repo1', name: 'Project Alpha' },
  { id: 'repo2', name: 'Project Beta' },
  { id: 'repo3', name: 'My Awesome Library' },
];

const documents: DocumentItem[] = [
  { id: 'doc1', repoId: 'repo1', name: 'README.md' },
  { id: 'doc2', repoId: 'repo1', name: 'utils.py' },
  { id: 'doc3', repoId: 'repo2', name: 'api/v1/endpoints.ts' },
];

const chatHistory = [
  {
    id: 'chat1',
    repoId: 'repo1',
    title: 'Initial questions about main.py',
    lastActivity: '2h ago',
  },
  {
    id: 'chat2',
    repoId: 'repo1',
    title: 'Generating README',
    lastActivity: '1d ago',
  },
  {
    id: 'chat3',
    repoId: 'repo2',
    title: 'Understanding API structure',
    lastActivity: '3d ago',
  },
];

// Simplified message list
const sampleMessages = [
  {
    id: 'msg1',
    type: 'user' as const,
    text: 'What does the `process_data` function in `utils.py` do?',
    timestamp: '10:30 AM',
    repoContext: 'Project Alpha',
  },
  {
    id: 'msg2',
    type: 'ai' as const,
    text: 'The `process_data` function in `utils.py` is responsible for cleaning and transforming the raw input data. It performs normalization, handles missing values, and formats the data for further processing.',
    timestamp: '10:31 AM',
  },
];

const suggestedCommands = [
  { title: 'Generate API docs', description: 'for the entire repository' },
  { title: 'Update README', description: 'with the latest code changes' },
  { title: 'Create a guide', description: 'on how to set up the project' },
  { title: 'Document a function', description: 'and explain what it does' },
];

const DeleteChatDialog = ({
  chat,
  onDelete,
  children,
}: {
  chat: Chat;
  onDelete: (chatId: string) => Promise<void>;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(chat.id);
      toast({
        title: 'Chat deleted',
        description: `"${chat.title || 'Untitled Chat'}" has been deleted.`,
      });
      setOpen(false);
    } catch (error: any) {
      console.error('Error deleting chat:', error);
      toast({
        title: 'Failed to delete chat',
        description: 'An unexpected error occurred while deleting the chat.',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Chat</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete "{chat.title || 'this chat'}"? This
            action cannot be undone.
            <br />
            <br />
            This will permanently delete all messages in this conversation.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleting}
            className="bg-red-600 text-white hover:bg-red-700 focus:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 dark:focus:bg-red-700"
          >
            {deleting ? 'Deleting...' : 'Delete Chat'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const ChatMessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const { toast } = useToast();
  const isUser = message.type === 'user';

  const handleCopyCode = (codeContent: string) => {
    navigator.clipboard
      .writeText(codeContent)
      .then(() => {
        toast({
          title: 'Copied to clipboard!',
          description: 'The code block has been copied.',
        });
      })
      .catch((err) => {
        toast({
          title: 'Copy failed',
          description: 'Could not copy code to clipboard.',
          variant: 'destructive',
        });
        console.error('Failed to copy: ', err);
      });
  };

  if (message.isLoading) {
    return (
      <div className="flex items-start space-x-3 mb-4">
        <Avatar className="h-8 w-8 flex-shrink-0">
          <AvatarFallback className="bg-muted">
            <Bot size={18} className="text-muted-foreground" />
          </AvatarFallback>
        </Avatar>
        <div className="p-3 rounded-lg bg-card border border-border shadow-sm">
          <div className="flex space-x-1.5 items-center h-5">
            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-typing-bounce-1"></div>
            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-typing-bounce-2"></div>
            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-typing-bounce-3"></div>
          </div>
        </div>
      </div>
    );
  }

  const renderContent = (text: string) => {
    if (message.isCode && text.includes('```')) {
      const parts = text.split(/```(\w*)\n([\s\S]*?)\n```/g);
      let codeContentToCopy = '';
      const renderedParts = parts
        .map((part, index) => {
          if (index % 3 === 2) {
            codeContentToCopy = part;
            const language = parts[index - 1] || 'plaintext';
            return (
              <div key={index} className="relative my-2 group">
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => handleCopyCode(codeContentToCopy)}
                  >
                    <Copy size={14} />
                    <span className="sr-only">Copy code</span>
                  </Button>
                </div>
                <pre className="bg-gray-800 dark:bg-gray-900 text-white p-3 rounded-md overflow-x-auto text-sm leading-relaxed">
                  <code className={`language-${language}`}>{part}</code>
                </pre>
              </div>
            );
          } else if (index % 3 === 0 && part.trim() !== '') {
            return (
              <span
                key={index}
                dangerouslySetInnerHTML={{
                  __html: part
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em>$1</em>')
                    .replace(
                      /`(.*?)`/g,
                      '<code class="bg-muted px-1 py-0.5 rounded text-sm font-mono">$1</code>'
                    )
                    .replace(/\n/g, '<br />'),
                }}
              />
            );
          }
          return null;
        })
        .filter(Boolean);

      if (
        renderedParts.length === 1 &&
        text.trim().startsWith('```') &&
        text.trim().endsWith('```')
      ) {
        return renderedParts[0];
      }
      return <>{renderedParts}</>;
    }
    return (
      <span
        dangerouslySetInnerHTML={{
          __html: text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(
              /`(.*?)`/g,
              '<code class="bg-muted px-1 py-0.5 rounded text-sm font-mono">$1</code>'
            )
            .replace(/\n/g, '<br />'),
        }}
      />
    );
  };

  return (
    <div
      className={cn(
        'flex w-full mb-4',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'flex items-start gap-3 max-w-[85%]',
          isUser ? 'flex-row-reverse' : ''
        )}
      >
        <Avatar className="h-8 w-8 flex-shrink-0">
          {isUser ? (
            <AvatarFallback className="bg-primary text-primary-foreground">
              <User size={18} />
            </AvatarFallback>
          ) : (
            <AvatarFallback className="bg-muted">
              <Bot size={18} className="text-muted-foreground" />
            </AvatarFallback>
          )}
        </Avatar>
        <div
          className={cn(
            'p-3 rounded-lg shadow-sm text-sm leading-relaxed',
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-card border border-border'
          )}
        >
          <div className="whitespace-pre-wrap">
            {renderContent(message.text)}
          </div>
          <p
            className={cn(
              'text-xs mt-1.5',
              isUser
                ? 'text-primary-foreground/70 text-right'
                : 'text-muted-foreground text-left'
            )}
          >
            {message.timestamp}
          </p>
        </div>
      </div>
    </div>
  );
};

const WelcomeSuggestions: React.FC<{
  onSuggestionClick: (text: string) => void;
}> = ({ onSuggestionClick }) => (
  <div className="text-center my-12">
    <div className="inline-block p-3 bg-primary/10 rounded-full mb-4">
      <Bot size={32} className="text-primary" />
    </div>
    <h2 className="text-2xl font-semibold mb-6">How can I help you today?</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
      {suggestedCommands.map((cmd) => (
        <button
          key={cmd.title}
          onClick={() => onSuggestionClick(cmd.title)}
          className="p-4 border rounded-lg text-left hover:bg-muted transition-colors"
        >
          <p className="font-semibold text-sm">{cmd.title}</p>
          <p className="text-muted-foreground text-sm">{cmd.description}</p>
        </button>
      ))}
    </div>
  </div>
);

export default function ChatPage() {
  const { isAuthenticated } = useAppStore();
  const router = useRouter();
  const {
    repositories,
    repositoriesLoading,
    selectedRepository,
    setSelectedRepository,
    messages,
    isConnected,
    isTyping,
    createNewChat,
    sendMessage,
    loadChatById,
    searchRepositories,
    chats,
    deleteChat,
  } = useChat();
  // Auth gate
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated]);

  // Local state for currentChat
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [selectedDocument, setSelectedDocument] = useState<
    DocumentItem | { id: 'ALL'; repoId: string; name: 'All Documents' } | null
  >(null);
  const [repoDocs, setRepoDocs] = useState<Documentation[]>([]);
  const [aiHealthy, setAiHealthy] = useState<boolean | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // AI health gate
  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const res = await aiApi.health();
        if (!mounted) return;
        setAiHealthy(res.data.success && res.data.data?.status === 'OK');
        setAiError(null);
      } catch (e: any) {
        if (!mounted) return;
        setAiHealthy(false);
        setAiError(
          'AI service is unavailable. Please start Ollama or update OLLAMA_BASE_URL.'
        );
      }
    };
    check();
    const id = setInterval(check, 15000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  // When a repository is selected, reset currentChat and default to All Documents
  const handleSelectRepository = (repo: (typeof repositories)[number]) => {
    setSelectedRepository(repo);
    setCurrentChat(null); // Always reset chat when switching repo
    if (repo) {
      setSelectedDocument({
        id: 'ALL',
        repoId: repo.id,
        name: 'All Documents',
      });
    } else {
      setSelectedDocument(null);
    }
  };

  // Load repository documents when selection changes
  useEffect(() => {
    const fetchDocs = async () => {
      if (!selectedRepository) {
        setRepoDocs([]);
        return;
      }
      try {
        const res = await repositoryApi.getDocs(selectedRepository.id);
        if (res.data.success) {
          setRepoDocs(res.data.data.docs || []);
        } else {
          setRepoDocs([]);
        }
      } catch (e) {
        console.error('Failed to load repository docs', e);
        setRepoDocs([]);
      }
    };
    fetchDocs();
  }, [selectedRepository]);

  // Ensure default selection = All Documents whenever repository changes
  useEffect(() => {
    if (!selectedRepository) return;
    const needsDefault =
      !selectedDocument ||
      ('repoId' in selectedDocument &&
        selectedDocument.repoId !== selectedRepository.id);
    if (needsDefault) {
      setSelectedDocument({
        id: 'ALL',
        repoId: selectedRepository.id,
        name: 'All Documents',
      });
    }
  }, [selectedRepository, selectedDocument]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const scope = selectedDocument
      ? selectedDocument.id === 'ALL'
        ? { all: true }
        : { docId: selectedDocument.id }
      : undefined;

    await sendMessage(inputMessage, scope);
    setInputMessage('');
  };

  const handleCreateNewChat = async () => {
    const newChat = await createNewChat(selectedRepository?.id);
    if (newChat) {
      setCurrentChat(newChat);
    }
  };

  const handleSelectChat = async (chatId: string) => {
    await loadChatById(chatId);
    const chat = chats.find((c) => c.id === chatId) || null;
    setCurrentChat(chat);
  };

  // Instant search with debounce
  useEffect(() => {
    const timeout = setTimeout(async () => {
      await searchRepositories(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery, searchRepositories]);

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Filter chats for the selected repository
  const filteredChats = (chats as Chat[]).filter(
    (chat: Chat) => (chat as Chat).repositoryId === selectedRepository?.id
  ) as Chat[];

  // Build display numbering for chats within the selected repository
  const chatOrderMap: Record<string, number> = (() => {
    try {
      const ordered = [...filteredChats].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const map: Record<string, number> = {};
      ordered.forEach((c, idx) => {
        map[c.id] = idx + 1; // Chat # starts at 1
      });
      return map;
    } catch {
      return {} as Record<string, number>;
    }
  })();

  // Block page if AI unhealthy
  if (aiHealthy === false || (aiHealthy !== null && !isConnected)) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center max-w-md">
          <WifiOff className="h-10 w-10 mx-auto mb-3 text-red-600" />
          <h2 className="text-xl font-semibold mb-2">
            Service is not available
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            {aiError ||
              'The AI or realtime connection is not reachable right now.'}
          </p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-[calc(100vh-4rem)] bg-background"
      style={{ width: '100%' }}
    >
      {/* Sidebar - Repository Selection */}
      <div className="w-80 border-r border-border bg-card flex flex-col h-full">
        <div className="p-4 border-b border-border flex-shrink-0">
          <h2 className="text-lg font-semibold mb-4">Select Repository</h2>

          {/* Search Repositories */}
          <div className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search repositories..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setSearchQuery(e.target.value)
                }
                className="pl-10 pr-8"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Connection Status hidden per requirement */}
        </div>

        {/* Repository List */}
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-4 space-y-2">
            {repositoriesLoading ? (
              // Loading skeleton
              <>
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                ))}
              </>
            ) : repositories.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <Database className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No repositories found</p>
              </div>
            ) : (
              repositories.map((repo: (typeof repositories)[number]) => (
                <Card
                  key={repo.id}
                  className={cn(
                    'cursor-pointer transition-colors hover:bg-accent',
                    selectedRepository?.id === repo.id &&
                      'bg-accent border-primary'
                  )}
                  onClick={() => handleSelectRepository(repo)}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-sm">{repo.name}</h3>
                      <GitFork className="h-4 w-4 text-muted-foreground" />
                    </div>
                    {repo.description && (
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                        {repo.description}
                      </p>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      {repo.language && (
                        <Badge variant="secondary" className="text-xs">
                          {repo.language}
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-xs">
                        {repo.type}
                      </Badge>
                      {repo.lastSync && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>{formatTime(repo.lastSync)}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="p-4 border-b border-border bg-card">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold">
                Smart Documentation Chat
              </h1>
              {selectedDocument ? (
                <p className="text-sm text-muted-foreground">
                  Context: {selectedDocument.name}
                </p>
              ) : selectedRepository ? (
                <p className="text-sm text-muted-foreground">
                  Context: {selectedRepository.name}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Select a repository to get started
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {currentChat && (
                <DeleteChatDialog chat={currentChat} onDelete={deleteChat}>
                  <Button variant="outline" size="sm">
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Chat
                  </Button>
                </DeleteChatDialog>
              )}
              <Button
                onClick={handleCreateNewChat}
                disabled={!selectedRepository && !selectedDocument}
              >
                <Plus className="h-4 w-4 mr-2" />
                New Chat
              </Button>
            </div>
          </div>
        </div>
        {currentChat ? (
          <>
            {/* Messages Area */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4 w-full">
                {messages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-12">
                    <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-medium mb-2">
                      Start a conversation
                    </h3>
                    <p>
                      Ask questions about{' '}
                      {selectedRepository?.name || 'your repository'}
                    </p>
                  </div>
                ) : (
                  messages.map((message: Message) => (
                    <div
                      key={message.id}
                      className={cn(
                        'flex gap-3',
                        message.role === 'USER'
                          ? 'justify-end'
                          : 'justify-start'
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[70%] rounded-lg px-4 py-2',
                          message.role === 'USER'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        )}
                      >
                        <p className="text-sm">{message.content}</p>
                        <p className="text-xs opacity-70 mt-1">
                          {formatTime(message.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex gap-3 justify-start">
                    <div className="bg-muted rounded-lg px-4 py-2">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce"></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            {/* Message Input with Document Dropdown */}
            <div className="p-4 border-t border-border bg-card">
              <div className="w-full">
                <div className="flex gap-2 items-center">
                  {/* Document Dropdown */}
                  <Select
                    value={selectedDocument?.id || 'ALL'}
                    onValueChange={(id) => {
                      if (id === 'ALL') {
                        if (selectedRepository) {
                          setSelectedDocument({
                            id: 'ALL',
                            repoId: selectedRepository.id,
                            name: 'All Documents',
                          });
                        }
                        return;
                      }
                      const doc = repoDocs.find((d) => d.id === id);
                      setSelectedDocument(
                        doc
                          ? {
                              id: doc.id,
                              name: doc.type,
                              repoId: doc.repositoryId,
                            }
                          : null
                      );
                    }}
                    disabled={!selectedRepository}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* All Documents option */}
                      <SelectItem value="ALL">All Documents</SelectItem>
                      {repoDocs
                        .filter(
                          (doc) => doc.repositoryId === selectedRepository?.id
                        )
                        .map((doc) => (
                          <SelectItem key={doc.id} value={doc.id}>
                            {doc.type}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder={`Ask about ${selectedRepository?.name || 'the repository'}...`}
                    value={inputMessage}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setInputMessage(e.target.value)
                    }
                    onKeyPress={(e: React.KeyboardEvent<HTMLInputElement>) =>
                      e.key === 'Enter' && handleSendMessage()
                    }
                    className="flex-1"
                    disabled={!isConnected}
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || !isConnected}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                {/* No explicit connected/disconnected banner */}
              </div>
            </div>
          </>
        ) : !selectedRepository ? (
          /* No Repository Selected */
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageCircle className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-xl font-medium mb-2">
                Welcome to SmartDocs AI
              </h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Select a repository from the sidebar to get started with
                AI-powered documentation chat.
              </p>
            </div>
          </div>
        ) : (
          /* Repository Selected but No Chat */
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageCircle className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-xl font-medium mb-2">
                Welcome to SmartDocs AI
              </h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Ready to start chatting about {selectedRepository.name}. Create
                a new chat to begin asking questions about your code.
              </p>
              <Button onClick={handleCreateNewChat}>
                <Plus className="h-4 w-4 mr-2" />
                Start Chatting with {selectedRepository.name}
              </Button>
              {/* Show chats for this repository if any */}
              <div className="mt-6">
                <h4 className="text-md font-semibold mb-2">
                  Chats for {selectedRepository.name}
                </h4>
                {filteredChats.length === 0 ? (
                  <p className="text-muted-foreground">No chats yet.</p>
                ) : (
                  <div className="space-y-2 mt-4">
                    {filteredChats.map((chat: Chat) => (
                      <div
                        key={chat.id}
                        className="p-2 rounded-md border hover:bg-muted transition-colors group"
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className="flex-1 cursor-pointer"
                            onClick={() => handleSelectChat(chat.id)}
                          >
                            <p className="text-sm font-medium truncate">
                              {chat.title ||
                                `${selectedRepository?.name || 'Project'} - Chat #${chatOrderMap[chat.id] || 1}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatTime(chat.updatedAt)}
                            </p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                >
                                  <MoreHorizontal className="h-3 w-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => handleSelectChat(chat.id)}
                                >
                                  <MessageCircle className="mr-2 h-4 w-4" />
                                  Open Chat
                                </DropdownMenuItem>
                                <DeleteChatDialog
                                  chat={chat}
                                  onDelete={deleteChat}
                                >
                                  <DropdownMenuItem
                                    onSelect={(e) => {
                                      e.preventDefault();
                                    }}
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50 focus:text-red-700 focus:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950 dark:focus:text-red-300 dark:focus:bg-red-950"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DeleteChatDialog>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
