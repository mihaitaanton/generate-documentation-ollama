'use client';

import React, { useState, useEffect } from 'react';
import { FileUploadZone } from '@/components/upload/FileUploadZone';
import { useFileUpload } from '@/hooks/useFileUpload';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Upload,
  Files,
  Shield,
  Clock,
  Trash2,
  Download,
  Eye,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApi } from '@/hooks/useApi';

interface FileItem {
  id: string;
  originalName: string;
  filename: string;
  size: number;
  mimetype: string;
  version: number;
  url: string;
  malwareStatus: 'pending' | 'clean' | 'infected' | 'failed';
  repository?: { id: string; name: string };
  versions?: { id: string; version: number; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getMalwareStatusIcon(status: string) {
  switch (status) {
    case 'clean':
      return <CheckCircle className="w-4 h-4 text-green-500" />;
    case 'infected':
      return <XCircle className="w-4 h-4 text-red-500" />;
    case 'failed':
      return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
    default:
      return <Clock className="w-4 h-4 text-blue-500" />;
  }
}

function getMalwareStatusColor(status: string) {
  switch (status) {
    case 'clean':
      return 'default';
    case 'infected':
      return 'destructive';
    case 'failed':
      return 'secondary';
    default:
      return 'outline';
  }
}

export default function FilesPage() {
  const [activeTab, setActiveTab] = useState('upload');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

  const { uploadedFiles, isUploading, uploadFiles, removeFile, clearFiles } =
    useFileUpload({
      endpoint: '/api/files/upload',
      onComplete: (fileId, response) => {
        toast.success(`File uploaded successfully!`);
        // Refresh file list
        refetchFiles();
      },
      onError: (fileId, error) => {
        toast.error(`Upload failed: ${error}`);
      },
      onAllComplete: (results) => {
        const successCount = results.filter((r) => r.success).length;
        const errorCount = results.filter((r) => !r.success).length;

        if (successCount > 0) {
          toast.success(`${successCount} file(s) uploaded successfully!`);
        }
        if (errorCount > 0) {
          toast.error(`${errorCount} file(s) failed to upload`);
        }
      },
    });

  const {
    data: filesData,
    loading: filesLoading,
    error: filesError,
    execute: refetchFiles,
  } = useApi<{ data: FileItem[] }>('/api/files');

  const files = filesData?.data || [];

  useEffect(() => {
    if (activeTab === 'files') {
      refetchFiles();
    }
  }, [activeTab, refetchFiles]);

  const handleFilesUpload = async (newFiles: File[]) => {
    await uploadFiles(newFiles);
  };

  const handleDeleteFile = async (fileId: string) => {
    try {
      const response = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (response.ok) {
        toast.success('File deleted successfully');
        refetchFiles();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to delete file');
      }
    } catch (error) {
      toast.error('Failed to delete file');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedFiles.length === 0) return;

    const deletePromises = selectedFiles.map((fileId) =>
      fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      })
    );

    try {
      await Promise.all(deletePromises);
      toast.success(`${selectedFiles.length} files deleted`);
      setSelectedFiles([]);
      refetchFiles();
    } catch (error) {
      toast.error('Some files failed to delete');
    }
  };

  const handleFileSelect = (fileId: string, selected: boolean) => {
    if (selected) {
      setSelectedFiles((prev) => [...prev, fileId]);
    } else {
      setSelectedFiles((prev) => prev.filter((id) => id !== fileId));
    }
  };

  const getUploadStats = () => {
    const total = uploadedFiles.length;
    const completed = uploadedFiles.filter(
      (f) => f.status === 'completed'
    ).length;
    const uploading = uploadedFiles.filter(
      (f) => f.status === 'uploading'
    ).length;
    const errors = uploadedFiles.filter((f) => f.status === 'error').length;

    return { total, completed, uploading, errors };
  };

  const stats = getUploadStats();

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">File Management</h1>
          <p className="text-muted-foreground">
            Upload, manage, and organize your files with advanced security
            scanning
          </p>
        </div>

        {selectedFiles.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">
              {selectedFiles.length} selected
            </span>
            <Button variant="destructive" size="sm" onClick={handleBulkDelete}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete Selected
            </Button>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upload" className="flex items-center space-x-2">
            <Upload className="w-4 h-4" />
            <span>Upload Files</span>
          </TabsTrigger>
          <TabsTrigger value="files" className="flex items-center space-x-2">
            <Files className="w-4 h-4" />
            <span>My Files ({files.length})</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center space-x-2">
            <Shield className="w-4 h-4" />
            <span>Security</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-6">
          {/* Upload Statistics */}
          {stats.total > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <Files className="w-5 h-5 text-blue-500" />
                    <div>
                      <p className="text-sm font-medium">Total Files</p>
                      <p className="text-2xl font-bold">{stats.total}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <div>
                      <p className="text-sm font-medium">Completed</p>
                      <p className="text-2xl font-bold">{stats.completed}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <RefreshCw className="w-5 h-5 text-blue-500" />
                    <div>
                      <p className="text-sm font-medium">Uploading</p>
                      <p className="text-2xl font-bold">{stats.uploading}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <XCircle className="w-5 h-5 text-red-500" />
                    <div>
                      <p className="text-sm font-medium">Errors</p>
                      <p className="text-2xl font-bold">{stats.errors}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* File Upload Zone */}
          <Card>
            <CardHeader>
              <CardTitle>Upload Files</CardTitle>
              <CardDescription>
                Drag and drop files or click to browse. All files are
                automatically scanned for malware.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUploadZone
                onFilesUpload={handleFilesUpload}
                onFileRemove={removeFile}
                uploadedFiles={uploadedFiles}
                disabled={isUploading}
                maxSize={100 * 1024 * 1024} // 100MB
                maxFiles={10}
              />

              {uploadedFiles.length > 0 && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {uploadedFiles.length} file(s) selected
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearFiles}
                    disabled={isUploading}
                  >
                    Clear All
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="files" className="space-y-6">
          {filesError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Failed to load files: {filesError}
              </AlertDescription>
            </Alert>
          )}

          {filesLoading ? (
            <div className="flex items-center justify-center p-8">
              <RefreshCw className="w-6 h-6 animate-spin mr-2" />
              Loading files...
            </div>
          ) : files.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Files className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  No files uploaded yet
                </h3>
                <p className="text-muted-foreground mb-4">
                  Upload your first file to get started
                </p>
                <Button onClick={() => setActiveTab('upload')}>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Files
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {files.map((file) => (
                <Card key={file.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <input
                          type="checkbox"
                          checked={selectedFiles.includes(file.id)}
                          onChange={(e) =>
                            handleFileSelect(file.id, e.target.checked)
                          }
                          className="rounded"
                        />

                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <h3 className="font-medium">{file.originalName}</h3>
                            <Badge variant="outline">v{file.version}</Badge>
                            <Badge
                              variant={getMalwareStatusColor(
                                file.malwareStatus
                              )}
                            >
                              {getMalwareStatusIcon(file.malwareStatus)}
                              <span className="ml-1">{file.malwareStatus}</span>
                            </Badge>
                          </div>

                          <div className="flex items-center space-x-4 text-sm text-muted-foreground mt-1">
                            <span>{formatFileSize(file.size)}</span>
                            <span>{file.mimetype}</span>
                            <span>
                              Uploaded{' '}
                              {new Date(file.createdAt).toLocaleDateString()}
                            </span>
                            {file.repository && (
                              <Badge variant="secondary">
                                {file.repository.name}
                              </Badge>
                            )}
                          </div>

                          {file.versions && file.versions.length > 1 && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {file.versions.length} versions available
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm" asChild>
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                        </Button>

                        <Button variant="outline" size="sm" asChild>
                          <a href={file.url} download={file.originalName}>
                            <Download className="w-4 h-4" />
                          </a>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteFile(file.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Security Features</CardTitle>
              <CardDescription>
                Overview of file security and scanning capabilities
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Malware Scanning</h3>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Automatic malware detection</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Hash-based threat detection</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Content pattern analysis</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Automatic file quarantine</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">File Management</h3>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>File versioning system</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Duplicate file detection</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Automatic file cleanup</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span>Secure file storage</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="text-lg font-semibold mb-4">
                  File Type Support
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <h4 className="font-medium mb-2">Documents</h4>
                    <ul className="space-y-1 text-muted-foreground">
                      <li>PDF</li>
                      <li>Word Documents</li>
                      <li>Text Files</li>
                      <li>Markdown</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">Code</h4>
                    <ul className="space-y-1 text-muted-foreground">
                      <li>JavaScript/TypeScript</li>
                      <li>Python</li>
                      <li>Java</li>
                      <li>C/C++</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">Images</h4>
                    <ul className="space-y-1 text-muted-foreground">
                      <li>JPEG/JPG</li>
                      <li>PNG</li>
                      <li>GIF</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">Archives</h4>
                    <ul className="space-y-1 text-muted-foreground">
                      <li>ZIP files</li>
                      <li>Project bundles</li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

