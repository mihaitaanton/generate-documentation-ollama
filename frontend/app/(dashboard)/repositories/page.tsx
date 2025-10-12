'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import DocumentTypeSelector from '@/components/DocumentTypeSelector';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus,
  Upload,
  Github,
  GitBranch,
  MoreHorizontal,
  Eye,
  RefreshCw,
  Trash2,
  Calendar,
  FileText,
  CheckCircle,
  XCircle,
  AlertCircle,
  Grid3X3,
  List,
  Search,
  X,
  GitFork,
  Clock,
  Database,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { repositoryApi, userApi, type Repository } from '@/lib/api';
import useAppStore from '@/lib/store';
import { useRouter } from 'next/navigation';
import { FileUploadZone } from '@/components/upload/FileUploadZone';
import { useSocketEvent } from '@/hooks/useSocket';

type ViewMode = 'grid' | 'list';

const getStatusIcon = (isActive: boolean, lastSync?: string) => {
  if (!isActive) {
    return <XCircle className="h-4 w-4 text-red-500" />;
  }

  if (lastSync) {
    const syncDate = new Date(lastSync);
    const now = new Date();
    const diffHours = (now.getTime() - syncDate.getTime()) / (1000 * 60 * 60);

    if (diffHours < 1) {
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    } else if (diffHours < 24) {
      return <RefreshCw className="h-4 w-4 text-blue-500" />;
    } else {
      return <AlertCircle className="h-4 w-4 text-yellow-500" />;
    }
  }

  return <CheckCircle className="h-4 w-4 text-green-500" />;
};

const getStatusBadge = (isActive: boolean, lastSync?: string) => {
  if (!isActive) {
    return <Badge variant="destructive">Inactive</Badge>;
  }

  if (lastSync) {
    const syncDate = new Date(lastSync);
    const now = new Date();
    const diffHours = (now.getTime() - syncDate.getTime()) / (1000 * 60 * 60);

    if (diffHours < 1) {
      return (
        <Badge
          variant="default"
          className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
        >
          Up to date
        </Badge>
      );
    } else if (diffHours < 24) {
      return (
        <Badge
          variant="default"
          className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
        >
          Recent
        </Badge>
      );
    } else {
      return (
        <Badge
          variant="default"
          className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
        >
          Outdated
        </Badge>
      );
    }
  }

  return (
    <Badge
      variant="default"
      className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
    >
      Active
    </Badge>
  );
};

// New functions for repository processing status
const getProcessingStatusIcon = (status?: string) => {
  switch (status) {
    case 'scanning':
      return (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-r-transparent" />
      );
    case 'processing':
      return (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-r-transparent" />
      );
    case 'extracting':
      return (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-green-500 border-r-transparent" />
      );
    case 'error':
      return <XCircle className="h-4 w-4 text-red-500" />;
    case 'ready':
    default:
      return <CheckCircle className="h-4 w-4 text-green-500" />;
  }
};

const getProcessingStatusBadge = (status?: string) => {
  switch (status) {
    case 'scanning':
      return (
        <Badge
          variant="secondary"
          className="bg-blue-50 text-blue-700 border-blue-200"
        >
          <div className="mr-1 h-2 w-2 animate-spin rounded-full border border-blue-500 border-r-transparent" />
          Security Scan
        </Badge>
      );
    case 'processing':
      return (
        <Badge
          variant="secondary"
          className="bg-orange-50 text-orange-700 border-orange-200"
        >
          <div className="mr-1 h-2 w-2 animate-spin rounded-full border border-orange-500 border-r-transparent" />
          Processing
        </Badge>
      );
    case 'extracting':
      return (
        <Badge
          variant="secondary"
          className="bg-green-50 text-green-700 border-green-200"
        >
          <div className="mr-1 h-2 w-2 animate-spin rounded-full border border-green-500 border-r-transparent" />
          Extracting
        </Badge>
      );
    case 'error':
      return <Badge variant="destructive">Error</Badge>;
    case 'ready':
    default:
      return <Badge variant="outline">Ready</Badge>;
  }
};

const getSourceIcon = (type: string) => {
  switch (type.toLowerCase()) {
    case 'github':
      return <Github className="h-4 w-4" />;
    case 'bitbucket':
      return <GitBranch className="h-4 w-4" />;
    case 'local':
      return <Upload className="h-4 w-4" />;
    default:
      return <FileText className="h-4 w-4" />;
  }
};

const getTypeBadge = (type: string) => {
  switch (type.toLowerCase()) {
    case 'github':
      return (
        <Badge
          variant="default"
          className="bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 text-xs"
        >
          <Github className="h-3 w-3 mr-1" />
          GitHub
        </Badge>
      );
    case 'bitbucket':
      return (
        <Badge
          variant="default"
          className="bg-blue-600 text-white dark:bg-blue-500 text-xs"
        >
          <GitBranch className="h-3 w-3 mr-1" />
          Bitbucket
        </Badge>
      );
    case 'local':
      return (
        <Badge
          variant="default"
          className="bg-green-600 text-white dark:bg-green-500 text-xs"
        >
          <Upload className="h-3 w-3 mr-1" />
          Local
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-xs">
          {type}
        </Badge>
      );
  }
};

const formatDate = (dateString?: string) => {
  if (!dateString) return 'Never';

  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours < 1) {
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''} ago`;
  } else if (diffHours < 24) {
    const hours = Math.floor(diffHours);
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  } else {
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
  }
};

const formatFileSize = (bytes?: number) => {
  if (!bytes) return 'Unknown size';

  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
};

// Format like: Last updated on 12th August 2025
const formatFullDateWithOrdinal = (dateString?: string) => {
  if (!dateString) return 'Unknown';
  const date = new Date(dateString);
  const day = date.getDate();
  const month = date.toLocaleString('en-US', { month: 'long' });
  const year = date.getFullYear();
  const ordinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  };
  return `${day}${ordinal(day)} ${month} ${year}`;
};

const UpdateLocalRepositoryDialog = ({
  repo,
  onUpdated,
}: {
  repo: Repository;
  onUpdated: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadLimits, setUploadLimits] = useState<{
    userLimitMB: number;
    userLimitBytes: number;
  } | null>(null);
  const { toast } = useToast();
  const { isAuthenticated } = useAppStore();

  // Local state for file management (not using useFileUpload hook for upload)
  const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Malware scan progress state
  const [scanProgress, setScanProgress] = useState<{
    status: 'idle' | 'scanning' | 'completed' | 'failed';
    message?: string;
    fileName?: string;
  }>({ status: 'idle' });

  // Fetch upload limits when modal opens
  useEffect(() => {
    if (!open) return;

    const fetchUploadLimits = async () => {
      try {
        if (isAuthenticated) {
          // Get user's specific limit
          const userResponse = await userApi.getProfile();
          if (userResponse.data.success) {
            const userLimitBytes = userResponse.data.data.maxUploadSize;
            setUploadLimits({
              userLimitMB:
                Math.round((userLimitBytes / (1024 * 1024)) * 100) / 100,
              userLimitBytes,
            });
          }
        }
      } catch (error) {
        console.error('Failed to fetch upload limits:', error);
        // Fallback to default 10MB
        setUploadLimits({
          userLimitMB: 10,
          userLimitBytes: 10 * 1024 * 1024,
        });
      }
    };

    fetchUploadLimits();
  }, [open, isAuthenticated]);

  // Clear files when dialog closes
  useEffect(() => {
    if (!open) {
      setUploadedFiles([]);
      setScanProgress({ status: 'idle' });
    }
  }, [open]);

  // Listen for malware scan progress updates
  useSocketEvent<{
    fileId: string;
    fileName: string;
    status: 'started' | 'completed' | 'failed';
    repositoryId: string;
    scanResult?: {
      isClean: boolean;
      threatName?: string;
    };
  }>('malware-scan-progress', (data) => {
    // Only handle updates for this repository
    if (data.repositoryId === repo.id) {
      switch (data.status) {
        case 'started':
          setScanProgress({
            status: 'scanning',
            message: `Scanning ${data.fileName} for malware...`,
            fileName: data.fileName,
          });
          break;
        case 'completed':
          if (data.scanResult?.isClean) {
            setScanProgress({
              status: 'completed',
              message: `✅ ${data.fileName} is clean and safe`,
              fileName: data.fileName,
            });
            // Auto-hide after 3 seconds
            setTimeout(() => {
              setScanProgress({ status: 'idle' });
            }, 3000);
          } else {
            setScanProgress({
              status: 'failed',
              message: `🚨 Malware detected: ${data.scanResult?.threatName || 'Unknown threat'}`,
              fileName: data.fileName,
            });
            toast({
              title: 'Malware Detected',
              description: `Repository update blocked: ${data.scanResult?.threatName} detected in "${data.fileName}"`,
              variant: 'destructive',
            });
          }
          break;
        case 'failed':
          setScanProgress({
            status: 'failed',
            message: `❌ Scan failed for ${data.fileName}`,
            fileName: data.fileName,
          });
          break;
      }
    }
  });

  const handleFilesUpload = (files: File[]) => {
    // Only allow one file for repository updates
    if (files.length > 0) {
      const file = files[0];

      // Validate file type
      if (!file.name.toLowerCase().endsWith('.zip')) {
        toast({
          title: 'Invalid file type',
          description: 'Please select a ZIP file only.',
          variant: 'destructive',
        });
        return;
      }

      // Validate file size
      const maxSize = uploadLimits?.userLimitBytes || 10 * 1024 * 1024;
      const maxSizeMB = uploadLimits?.userLimitMB || 10;

      if (file.size > maxSize) {
        toast({
          title: 'File too large',
          description: `Please select a ZIP file smaller than ${maxSizeMB}MB.`,
          variant: 'destructive',
        });
        return;
      }

      // Add file to our local state (just for UI display)
      const fileId = Math.random().toString(36).substr(2, 9);
      setUploadedFiles([
        {
          id: fileId,
          file,
          progress: 100,
          status: 'completed',
          preview: undefined,
        },
      ]);
    }
  };

  const removeFile = (fileId: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const onSubmit = async () => {
    const selectedFile = uploadedFiles.find((f) => f.status === 'completed');
    if (!selectedFile) {
      toast({
        title: 'File required',
        description: 'Please select a ZIP file first.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      // Use the repository update API directly
      await repositoryApi.updateLocal(repo.id, selectedFile.file);
      toast({
        title: 'Repository update started',
        description: `${repo.name} is being updated. The file will be scanned for security and then processed.`,
      });

      // Reset the scan progress to start fresh
      setScanProgress({ status: 'idle' });

      setOpen(false);
      setUploadedFiles([]);
      onUpdated();
    } catch (e: any) {
      toast({
        title: 'Update failed',
        description: e?.response?.data?.error || 'Could not update repository.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
          <Upload className="mr-2 h-4 w-4" /> Update Repository
        </DropdownMenuItem>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Update Repository</DialogTitle>
          <DialogDescription>
            Upload a new ZIP file to update "{repo.name}". This will replace the
            existing files and regenerate documentation.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[calc(85vh-12rem)] sm:max-h-[calc(90vh-12rem)] overflow-y-auto pr-2">
          <div className="space-y-6">
            <FileUploadZone
              onFilesUpload={handleFilesUpload}
              onFileRemove={removeFile}
              uploadedFiles={uploadedFiles}
              maxSize={uploadLimits?.userLimitBytes || 10 * 1024 * 1024}
              maxFiles={1}
              acceptedTypes={[
                'application/zip',
                'application/x-zip-compressed',
              ]}
              disabled={isUploading || loading}
              mode="update"
              className="w-full"
            />

            {/* Malware Scan Progress */}
            {scanProgress.status !== 'idle' && (
              <div
                className={cn(
                  'rounded-lg p-4 border',
                  scanProgress.status === 'scanning' &&
                    'bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800',
                  scanProgress.status === 'completed' &&
                    'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800',
                  scanProgress.status === 'failed' &&
                    'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800'
                )}
              >
                <div className="flex items-center gap-3">
                  {scanProgress.status === 'scanning' && (
                    <RefreshCw className="h-4 w-4 animate-spin text-blue-600 flex-shrink-0" />
                  )}
                  {scanProgress.status === 'completed' && (
                    <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                  )}
                  {scanProgress.status === 'failed' && (
                    <XCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
                  )}
                  <div className="text-sm">
                    <p className="font-medium">
                      {scanProgress.status === 'scanning' &&
                        'Security Scan in Progress'}
                      {scanProgress.status === 'completed' &&
                        'Security Scan Complete'}
                      {scanProgress.status === 'failed' &&
                        'Security Scan Failed'}
                    </p>
                    <p className="text-muted-foreground">
                      {scanProgress.message}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-muted/30 rounded-lg p-4 border border-dashed">
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>
                    <strong>What happens when you update:</strong>
                  </p>
                  <ul className="space-y-1 ml-4 list-disc">
                    <li>
                      Your file will be scanned for malware before processing
                    </li>
                    <li>
                      All existing files will be replaced with the new ZIP
                      contents
                    </li>
                    <li>Documentation will be automatically regenerated</li>
                    <li>
                      Chat history will be preserved but may reference old files
                    </li>
                    <li>
                      Repository metadata (name, description) will remain
                      unchanged
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <Button
              onClick={onSubmit}
              disabled={
                loading ||
                isUploading ||
                uploadedFiles.length === 0 ||
                !uploadedFiles.some((f) => f.status === 'completed')
              }
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Updating Repository...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Update Repository
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const AddRepositoryModal = ({ onAdd }: { onAdd: () => void }) => {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('upload');
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    language: '',
  });
  const [selectedDocTypes, setSelectedDocTypes] = useState<
    Record<string, boolean>
  >({});
  const [uploadLimits, setUploadLimits] = useState<{
    userLimitMB: number;
    userLimitBytes: number;
  } | null>(null);
  const { toast } = useToast();
  const { isAuthenticated } = useAppStore();

  // Malware scan progress state for new repositories
  const [scanProgress, setScanProgress] = useState<{
    status: 'idle' | 'scanning' | 'completed' | 'failed';
    message?: string;
    fileName?: string;
    repositoryId?: string;
  }>({ status: 'idle' });

  // Fetch upload limits when modal opens
  useEffect(() => {
    if (!open) return;

    const fetchUploadLimits = async () => {
      try {
        if (isAuthenticated) {
          // Get user's specific limit
          const userResponse = await userApi.getProfile();
          if (userResponse.data.success) {
            const userLimitBytes = userResponse.data.data.maxUploadSize;
            setUploadLimits({
              userLimitMB:
                Math.round((userLimitBytes / (1024 * 1024)) * 100) / 100,
              userLimitBytes,
            });
          }
        } else {
          // Get default limits for unauthenticated users
          const limitsResponse = await userApi.getUploadLimits();
          if (limitsResponse.data.success) {
            setUploadLimits({
              userLimitMB: limitsResponse.data.data.defaultLimitMB,
              userLimitBytes: limitsResponse.data.data.defaultLimitBytes,
            });
          }
        }
      } catch (error) {
        console.error('Failed to fetch upload limits:', error);
        // Fallback to default 10MB
        setUploadLimits({
          userLimitMB: 10,
          userLimitBytes: 10 * 1024 * 1024,
        });
      }
    };

    fetchUploadLimits();
  }, [open, isAuthenticated]);

  // Clear state when dialog closes
  useEffect(() => {
    if (!open) {
      setScanProgress({ status: 'idle' });
    }
  }, [open]);

  // Listen for malware scan progress updates for new repositories
  useSocketEvent<{
    fileId: string;
    fileName: string;
    status: 'started' | 'completed' | 'failed';
    repositoryId: string;
    scanResult?: {
      isClean: boolean;
      threatName?: string;
    };
  }>('malware-scan-progress', (data) => {
    // Only handle updates for repositories being created
    if (
      scanProgress.repositoryId &&
      data.repositoryId === scanProgress.repositoryId
    ) {
      switch (data.status) {
        case 'started':
          setScanProgress((prev) => ({
            ...prev,
            status: 'scanning',
            message: `Scanning ${data.fileName} for malware...`,
            fileName: data.fileName,
          }));
          break;
        case 'completed':
          if (data.scanResult?.isClean) {
            setScanProgress((prev) => ({
              ...prev,
              status: 'completed',
              message: `✅ ${data.fileName} is clean and safe`,
              fileName: data.fileName,
            }));
            // Auto-hide after 3 seconds
            setTimeout(() => {
              setScanProgress({ status: 'idle' });
            }, 3000);
          } else {
            setScanProgress((prev) => ({
              ...prev,
              status: 'failed',
              message: `🚨 Malware detected: ${data.scanResult?.threatName || 'Unknown threat'}`,
              fileName: data.fileName,
            }));
            toast({
              title: 'Malware Detected',
              description: `Repository creation blocked: ${data.scanResult?.threatName} detected in "${data.fileName}"`,
              variant: 'destructive',
            });
          }
          break;
        case 'failed':
          setScanProgress((prev) => ({
            ...prev,
            status: 'failed',
            message: `❌ Scan failed for ${data.fileName}`,
            fileName: data.fileName,
          }));
          break;
      }
    }
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.zip')) {
      toast({
        title: 'Invalid file type',
        description: 'Please select a ZIP file only.',
        variant: 'destructive',
      });
      event.target.value = ''; // Reset file input
      setSelectedFile(null);
      return;
    }

    // Validate file size using user's upload limit
    const maxSize = uploadLimits?.userLimitBytes || 10 * 1024 * 1024; // Default 10MB
    const maxSizeMB = uploadLimits?.userLimitMB || 10;
    if (file.size > maxSize) {
      toast({
        title: 'File too large',
        description: `Please select a ZIP file smaller than ${maxSizeMB}MB.`,
        variant: 'destructive',
      });
      event.target.value = ''; // Reset file input
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);

    // Auto-populate repository name from file name if not already set
    if (!formData.name.trim()) {
      const fileName = file.name.replace(/\.zip$/i, '');
      setFormData((prev) => ({ ...prev, name: fileName }));
    }
  };

  const handleSubmit = async (source: string) => {
    if (!formData.name.trim()) {
      toast({
        title: 'Name required',
        description: 'Please enter a repository name.',
        variant: 'destructive',
      });
      return;
    }

    if (source === 'local' && !selectedFile) {
      toast({
        title: 'File required',
        description: 'Please select a ZIP file to upload.',
        variant: 'destructive',
      });
      return;
    }

    if (source === 'github' || source === 'bitbucket') {
      toast({
        title: 'Coming Soon',
        description: `${source === 'github' ? 'GitHub' : 'Bitbucket'} integration is not yet available. Please use ZIP upload instead.`,
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        type: source as 'github' | 'bitbucket' | 'local',
        language: formData.language.trim() || undefined,
        documentationTypes: selectedDocTypes,
        ...(selectedFile && { file: selectedFile }),
      };

      const response = await repositoryApi.create(payload);

      if (response.data.success) {
        const repositoryId = response.data.data?.id;

        toast({
          title: 'Repository creation started',
          description: `"${formData.name}" is being created. The file will be scanned for security and then processed.`,
        });

        // Set up scan progress tracking for this repository
        if (repositoryId) {
          setScanProgress({
            status: 'idle',
            repositoryId: repositoryId,
          });
        }

        setOpen(false);
        setFormData({
          name: '',
          description: '',
          language: '',
        });
        setSelectedFile(null);
        setSelectedDocTypes({
          releaseNotes: false,
          applicationOverview: false,
          apiList: false,
        });
        onAdd(); // Refresh the repository list
      }
    } catch (error: any) {
      console.error('Error creating repository:', error);
      toast({
        title: 'Failed to create repository',
        description:
          error.response?.data?.error || 'An unexpected error occurred.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Repository
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Add Repository</DialogTitle>
          <DialogDescription>
            Connect a GitHub/Bitbucket repository or upload a ZIP file
            containing your project to get started with AI-powered
            documentation.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[calc(85vh-12rem)] sm:max-h-[calc(90vh-12rem)] overflow-y-auto pr-2">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-3 sticky top-0 bg-background z-10 mb-4">
              <TabsTrigger value="upload">Upload ZIP</TabsTrigger>
              <TabsTrigger value="github">GitHub</TabsTrigger>
              <TabsTrigger value="bitbucket">Bitbucket</TabsTrigger>
            </TabsList>

            <div className="pb-4">
              <TabsContent value="upload" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="upload-name">Repository Name</Label>
                  <Input
                    id="upload-name"
                    placeholder="My Project"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="upload-description">Description</Label>
                  <Textarea
                    id="upload-description"
                    placeholder="Brief description of your project..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="upload-language">
                    Programming Language (Optional)
                  </Label>
                  <Input
                    id="upload-language"
                    placeholder="e.g., JavaScript, Python, Java"
                    value={formData.language}
                    onChange={(e) =>
                      setFormData({ ...formData, language: e.target.value })
                    }
                  />
                </div>

                <DocumentTypeSelector
                  selectedTypes={selectedDocTypes}
                  onSelectionChange={setSelectedDocTypes}
                  maxSelections={8}
                  showRecommended={true}
                />

                <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                  <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">Upload ZIP file</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Select a ZIP file containing your project files (max{' '}
                    {uploadLimits?.userLimitMB || 10}MB)
                  </p>
                  {selectedFile ? (
                    <div className="mb-4 p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">{selectedFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  ) : null}
                  <div className="relative">
                    <input
                      type="file"
                      accept=".zip"
                      onChange={handleFileSelect}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      disabled={loading}
                    />
                    <Button variant="outline" disabled={loading}>
                      {selectedFile ? 'Change File' : 'Browse ZIP Files'}
                    </Button>
                  </div>
                </div>
                <Button
                  onClick={() => handleSubmit('local')}
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? 'Creating...' : 'Create Repository'}
                </Button>
              </TabsContent>

              <TabsContent value="github" className="space-y-4">
                <div className="text-center py-12">
                  <Github className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                  <h3 className="text-xl font-medium mb-2">
                    GitHub Integration
                  </h3>
                  <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                    Direct GitHub repository integration is coming soon. You can
                    currently upload your project as a ZIP file.
                  </p>
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-muted rounded-lg">
                    <span className="text-sm font-medium">Status:</span>
                    <Badge variant="secondary">Coming Soon</Badge>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="bitbucket" className="space-y-4">
                <div className="text-center py-12">
                  <GitBranch className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                  <h3 className="text-xl font-medium mb-2">
                    Bitbucket Integration
                  </h3>
                  <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                    Direct Bitbucket repository integration is coming soon. You
                    can currently upload your project as a ZIP file.
                  </p>
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-muted rounded-lg">
                    <span className="text-sm font-medium">Status:</span>
                    <Badge variant="secondary">Coming Soon</Badge>
                  </div>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const DeleteRepositoryDialog = ({
  repo,
  onDelete,
}: {
  repo: Repository;
  onDelete: (repo: Repository) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(repo);
    setDeleting(false);
    setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
          className="text-red-600 hover:text-red-700 hover:bg-red-50 focus:text-red-700 focus:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950 dark:focus:text-red-300 dark:focus:bg-red-950"
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Repository</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete "{repo.name}"? This action cannot be
            undone.
            <br />
            <br />
            <strong>This will also permanently delete:</strong>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>All chat conversations related to this repository</li>
              <li>All messages within those conversations</li>
              <li>All generated documentation for this repository</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? 'Deleting...' : 'Delete Repository'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const RepositoryCard = ({
  repo,
  onAction,
  onDelete,
}: {
  repo: Repository;
  onAction: (action: string, repo: Repository) => void;
  onDelete: (repo: Repository) => void;
}) => {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {getSourceIcon(repo.type)}
            <CardTitle className="text-lg">{repo.name}</CardTitle>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onAction('view', repo)}>
                <Eye className="mr-2 h-4 w-4" />
                View Details
              </DropdownMenuItem>
              {repo.type === 'local' && (
                <UpdateLocalRepositoryDialog
                  repo={repo}
                  onUpdated={() => onAction('view', repo)}
                />
              )}
              {repo.type !== 'local' && (
                <>
                  <DropdownMenuItem onClick={() => onAction('sync', repo)}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Sync Repository
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DeleteRepositoryDialog repo={repo} onDelete={onDelete} />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Last updated on{' '}
          {formatFullDateWithOrdinal(repo.updatedAt as unknown as string)}
        </p>
        <div className="flex items-center gap-2">
          {/* Always show processing status for local repositories */}
          {repo.type === 'local' ? (
            <>
              {getProcessingStatusIcon(repo.status)}
              {getProcessingStatusBadge(repo.status)}
            </>
          ) : (
            <>
              {getStatusIcon(repo.isActive, repo.lastSync)}
              {getStatusBadge(repo.isActive, repo.lastSync)}
            </>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {repo.description && (
          <CardDescription className="mb-3 line-clamp-2">
            {repo.description}
          </CardDescription>
        )}
        <div className="flex flex-wrap gap-2 mb-3">
          {repo.language && (
            <Badge variant="secondary" className="text-xs">
              {repo.language}
            </Badge>
          )}
          {getTypeBadge(repo.type)}
          {repo.size && (
            <Badge variant="outline" className="text-xs">
              {formatFileSize(repo.size)}
            </Badge>
          )}
        </div>
        <div className="space-y-1 text-sm text-muted-foreground">
          {repo.type !== 'local' && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>Last sync: {formatDate(repo.lastSync)}</span>
            </div>
          )}
          {repo.url && (
            <div className="flex items-center gap-1">
              <GitFork className="h-3 w-3" />
              <span className="truncate">{repo.url}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

const RepositoryListItem = ({
  repo,
  onAction,
  onDelete,
}: {
  repo: Repository;
  onAction: (action: string, repo: Repository) => void;
  onDelete: (repo: Repository) => void;
}) => {
  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {getSourceIcon(repo.type)}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-medium truncate">{repo.name}</h3>
                {/* Always show status - processing status for local, sync status for others */}
                {repo.type === 'local' ? (
                  <>
                    {getProcessingStatusIcon(repo.status)}
                    {getProcessingStatusBadge(repo.status)}
                  </>
                ) : (
                  <>
                    {getStatusIcon(repo.isActive, repo.lastSync)}
                    {getStatusBadge(repo.isActive, repo.lastSync)}
                  </>
                )}
              </div>
              {repo.description && (
                <p className="text-sm text-muted-foreground truncate">
                  {repo.description}
                </p>
              )}
              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                {repo.type !== 'local' && (
                  <span>Last sync: {formatDate(repo.lastSync)}</span>
                )}
                {repo.language && <span>Language: {repo.language}</span>}
                {repo.size && <span>Size: {formatFileSize(repo.size)}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {repo.language && (
                <Badge variant="secondary" className="text-xs">
                  {repo.language}
                </Badge>
              )}
              {getTypeBadge(repo.type)}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onAction('view', repo)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                {repo.type === 'local' && (
                  <UpdateLocalRepositoryDialog
                    repo={repo}
                    onUpdated={() => onAction('view', repo)}
                  />
                )}
                {repo.type !== 'local' && (
                  <>
                    <DropdownMenuItem onClick={() => onAction('sync', repo)}>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Sync Repository
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DeleteRepositoryDialog repo={repo} onDelete={onDelete} />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const RepositoryDetailsModal = ({
  repo,
  open,
  onClose,
}: {
  repo: Repository;
  open: boolean;
  onClose: () => void;
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<any>(null);
  const [activityOffset, setActivityOffset] = useState(0);
  const [activityLoading, setActivityLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;

    const fetchDetails = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await repositoryApi.getDetails(repo.id, {
          offset: 0,
          limit: 20,
        });
        if (response.data.success) {
          setDetails(response.data.data);
          setActivityOffset(20);
        } else {
          setError('Failed to fetch repository details.');
        }
      } catch (error: any) {
        setError('Error fetching repository details: ' + error.message);
        console.error('Error fetching repository details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [repo.id, open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getSourceIcon(repo.type)}
            {repo.name}
          </DialogTitle>
          <DialogDescription>
            Repository details and information
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[calc(85vh-12rem)] sm:max-h-[calc(90vh-12rem)] overflow-y-auto pr-2">
          {loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <Skeleton className="h-5 w-32 mb-3" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <Skeleton className="h-5 w-32 mb-3" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
              <h3 className="text-lg font-medium mb-2">
                Failed to load repository details
              </h3>
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={onClose} variant="outline">
                Close
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Basic Repository Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Repository Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2 text-sm">
                      {getTypeBadge(repo.type)}
                      {repo.language && (
                        <Badge variant="secondary">{repo.language}</Badge>
                      )}
                    </div>
                    {repo.description && (
                      <p className="text-sm text-muted-foreground">
                        {repo.description}
                      </p>
                    )}
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>Created: {formatDate(repo.createdAt)}</span>
                      </div>
                      {repo.type !== 'local' && (
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span>Last Sync: {formatDate(repo.lastSync)}</span>
                        </div>
                      )}
                      {repo.url && (
                        <div className="flex items-center gap-2">
                          <GitFork className="h-4 w-4 text-muted-foreground" />
                          <span className="truncate">URL: {repo.url}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Statistics</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Database className="h-4 w-4 text-muted-foreground" />
                          <span>Total Size:</span>
                        </div>
                        <span className="font-medium">
                          {formatFileSize(details?.totalSize || 0)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span>Files:</span>
                        </div>
                        <span className="font-medium">
                          {details?.totalFiles || 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MessageCircle className="h-4 w-4 text-muted-foreground" />
                          <span>Chats:</span>
                        </div>
                        <span className="font-medium">
                          {details?.chats?.length || 0}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Recent Activity */}
              {details?.recentActivity && details.recentActivity.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-64 overflow-auto pr-2">
                      {details.recentActivity.map(
                        (activity: any, index: number) => (
                          <div
                            key={`${activity.timestamp}-${index}`}
                            className="flex items-center justify-between text-sm"
                          >
                            <span>{activity.message}</span>
                            <span className="text-xs text-muted-foreground">
                              {formatDate(activity.timestamp)}
                            </span>
                          </div>
                        )
                      )}
                      {details.recentActivityTotal >
                        details.recentActivity.length && (
                        <div className="flex justify-center pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={activityLoading}
                            onClick={async () => {
                              try {
                                setActivityLoading(true);
                                const resp = await repositoryApi.getDetails(
                                  repo.id,
                                  {
                                    offset: activityOffset,
                                    limit: 20,
                                  }
                                );
                                if (resp.data.success) {
                                  setDetails((prev: any) => ({
                                    ...prev,
                                    recentActivity: [
                                      ...(prev?.recentActivity || []),
                                      ...(resp.data.data.recentActivity || []),
                                    ],
                                    recentActivityTotal:
                                      resp.data.data.recentActivityTotal ??
                                      prev?.recentActivityTotal,
                                  }));
                                  setActivityOffset((o) => o + 20);
                                }
                              } finally {
                                setActivityLoading(false);
                              }
                            }}
                          >
                            {activityLoading ? 'Loading...' : 'Load more'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Related Chats */}
              {details?.chats && details.chats.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Related Chats</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {details.chats.map((chat: any) => (
                        <div
                          key={chat.id}
                          className="flex items-center justify-between p-2 border rounded-md"
                        >
                          <div>
                            <p className="text-sm font-medium">
                              {chat.title || 'Untitled Chat'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {chat.messagesCount} messages •{' '}
                              {formatDate(chat.createdAt)}
                            </p>
                          </div>
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/chat?chatId=${chat.id}`}>Open</Link>
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default function RepositoriesPage() {
  const { isAuthenticated } = useAppStore();
  const router = useRouter();
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
  const { toast } = useToast();

  // Load repositories from API
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    loadRepositories();
  }, [isAuthenticated]);

  const loadRepositories = async () => {
    try {
      setLoading(true);
      const response = await repositoryApi.getAll();
      if (response.data.success) {
        setRepositories(response.data.data);
      }
    } catch (error) {
      console.error('Error loading repositories:', error);
      toast({
        title: 'Error loading repositories',
        description:
          'Could not load repositories. Please check your connection.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddRepository = () => {
    // Refresh the list after adding
    loadRepositories();
  };

  const handleRepositoryAction = (action: string, repo: Repository) => {
    setSelectedRepo(repo);
    switch (action) {
      case 'view':
        // No toast for view, details will be shown in a modal
        break;
      case 'sync':
        toast({
          title: 'Syncing Repository',
          description: `${repo.name} is being synchronized...`,
        });
        break;
      case 'delete':
        // Delete will be handled by the confirmation dialog
        break;
    }
  };

  const handleDeleteRepository = async (repo: Repository) => {
    try {
      const response = await repositoryApi.delete(repo.id);

      if (response.data.success) {
        toast({
          title: 'Repository deleted',
          description: `"${repo.name}" and ${response.data.data.deletedChats} related chats have been deleted.`,
        });

        loadRepositories(); // Refresh the repository list
      }
    } catch (error: any) {
      console.error('Error deleting repository:', error);
      toast({
        title: 'Failed to delete repository',
        description:
          error.response?.data?.error || 'An unexpected error occurred.',
        variant: 'destructive',
      });
    }
  };

  // Instant search with debounce
  useEffect(() => {
    const timeout = setTimeout(async () => {
      try {
        setLoading(true);
        const response = await repositoryApi.getAll({ search: searchQuery });
        if (response.data.success) {
          setRepositories(response.data.data);
        }
      } catch (error) {
        console.error('Error searching repositories:', error);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const filteredRepositories = repositories.filter(
    (repo) =>
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (repo.description &&
        repo.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="flex flex-col space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Repositories</h1>
            <p className="text-muted-foreground">
              Manage your connected repositories and uploaded projects
            </p>
          </div>
          <AddRepositoryModal onAdd={handleAddRepository} />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search repositories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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

          <div className="flex items-center gap-2">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="icon"
              onClick={() => setViewMode('grid')}
            >
              <Grid3X3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="icon"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {loading ? (
          <div
            className={cn(
              'gap-6',
              viewMode === 'grid'
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                : 'space-y-4'
            )}
          >
            {[...Array(6)].map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-3 w-full mb-2" />
                  <Skeleton className="h-3 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredRepositories.length === 0 ? (
          <div className="text-center py-12">
            <Database className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No repositories found</h3>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? 'No repositories match your search. Try a different search term.'
                : 'Get started by adding your first repository.'}
            </p>
            {!searchQuery && <AddRepositoryModal onAdd={handleAddRepository} />}
          </div>
        ) : (
          <div
            className={cn(
              'gap-6',
              viewMode === 'grid'
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                : 'space-y-4'
            )}
          >
            {filteredRepositories.map((repo) =>
              viewMode === 'grid' ? (
                <RepositoryCard
                  key={repo.id}
                  repo={repo}
                  onAction={handleRepositoryAction}
                  onDelete={handleDeleteRepository}
                />
              ) : (
                <RepositoryListItem
                  key={repo.id}
                  repo={repo}
                  onAction={handleRepositoryAction}
                  onDelete={handleDeleteRepository}
                />
              )
            )}
          </div>
        )}
      </div>

      {selectedRepo && (
        <RepositoryDetailsModal
          repo={selectedRepo}
          open={!!selectedRepo}
          onClose={() => setSelectedRepo(null)}
        />
      )}
    </div>
  );
}
