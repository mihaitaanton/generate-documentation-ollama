'use client';

import React, { useCallback, useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Upload,
  File,
  X,
  Check,
  AlertTriangle,
  FileType,
  Image,
  FileText,
  Archive,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

export interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
  preview?: string;
  url?: string;
}

interface FileUploadZoneProps {
  onFilesUpload: (files: File[]) => void;
  onFileRemove: (fileId: string) => void;
  uploadedFiles: UploadFile[];
  maxSize?: number; // in bytes
  maxFiles?: number;
  acceptedTypes?: string[];
  className?: string;
  disabled?: boolean;
  mode?: 'upload' | 'update'; // For both upload and update functionality
}

const ALLOWED_TYPES = [
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'text/markdown',
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'application/json',
  'text/javascript',
  'text/typescript',
  'text/css',
  'text/html',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const DEFAULT_MAX_SIZE = 100 * 1024 * 1024; // 100MB
const DEFAULT_MAX_FILES = 10;

function getFileIcon(file: File) {
  const type = file.type;

  if (type.startsWith('image/')) return <Image className="w-6 h-6" />;
  if (type.includes('zip') || type.includes('archive'))
    return <Archive className="w-6 h-6" />;
  if (
    type.includes('text') ||
    type.includes('markdown') ||
    type.includes('json')
  )
    return <FileText className="w-6 h-6" />;
  if (type.includes('pdf') || type.includes('document'))
    return <FileType className="w-6 h-6" />;

  return <File className="w-6 h-6" />;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function generatePreview(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    } else {
      resolve(null);
    }
  });
}

export function FileUploadZone({
  onFilesUpload,
  onFileRemove,
  uploadedFiles,
  maxSize = DEFAULT_MAX_SIZE,
  maxFiles = DEFAULT_MAX_FILES,
  acceptedTypes = ALLOWED_TYPES,
  className,
  disabled = false,
  mode = 'upload',
}: FileUploadZoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback(
    (file: File): string | null => {
      // Check file size
      if (file.size > maxSize) {
        return `File "${file.name}" is too large. Maximum size is ${formatFileSize(maxSize)}.`;
      }

      // Check file type
      if (acceptedTypes.length > 0 && !acceptedTypes.includes(file.type)) {
        // Also check by file extension as fallback
        const extension = '.' + file.name.split('.').pop()?.toLowerCase();
        const hasValidExtension = acceptedTypes.some((type) => {
          if (type === 'application/zip') return ['.zip'].includes(extension);
          if (type === 'text/plain') return ['.txt'].includes(extension);
          if (type === 'text/markdown')
            return ['.md', '.markdown'].includes(extension);
          if (type === 'application/pdf') return ['.pdf'].includes(extension);
          if (type.startsWith('image/'))
            return ['.jpg', '.jpeg', '.png', '.gif'].includes(extension);
          if (type === 'application/json') return ['.json'].includes(extension);
          if (type === 'text/javascript')
            return ['.js', '.jsx'].includes(extension);
          if (type === 'text/typescript')
            return ['.ts', '.tsx'].includes(extension);
          return false;
        });

        if (!hasValidExtension) {
          return `File type "${file.type}" is not supported.`;
        }
      }

      return null;
    },
    [maxSize, acceptedTypes]
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      setValidationErrors([]);

      // Check total file count
      if (uploadedFiles.length + acceptedFiles.length > maxFiles) {
        setValidationErrors([
          `Cannot upload more than ${maxFiles} files at once.`,
        ]);
        return;
      }

      // Validate each file
      const errors: string[] = [];
      const validFiles: File[] = [];

      for (const file of acceptedFiles) {
        const error = validateFile(file);
        if (error) {
          errors.push(error);
        } else {
          validFiles.push(file);
        }
      }

      if (errors.length > 0) {
        setValidationErrors(errors);
      }

      if (validFiles.length > 0) {
        onFilesUpload(validFiles);
      }
    },
    [uploadedFiles.length, maxFiles, validateFile, onFilesUpload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled,
    maxFiles,
    maxSize,
    accept: acceptedTypes.reduce(
      (acc, type) => {
        acc[type] = [];
        return acc;
      },
      {} as Record<string, string[]>
    ),
  });

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) {
      onDrop(files);
    }
  };

  return (
    <div className={cn('w-full space-y-4', className)}>
      {/* Drag and Drop Zone */}
      <Card
        className={cn(
          'border-2 border-dashed transition-colors',
          isDragActive || dragActive
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <CardContent
          {...getRootProps()}
          className="flex flex-col items-center justify-center p-8 text-center space-y-4 min-h-[200px]"
        >
          <input {...getInputProps()} ref={fileInputRef} />
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileInputChange}
            multiple
            accept={acceptedTypes.join(',')}
            className="hidden"
          />

          <div
            className={cn(
              'w-16 h-16 rounded-full bg-muted flex items-center justify-center',
              isDragActive && 'bg-primary/10'
            )}
          >
            <Upload
              className={cn(
                'w-8 h-8 text-muted-foreground',
                isDragActive && 'text-primary'
              )}
            />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold">
              {mode === 'update' ? 'Update Files' : 'Upload Files'}
            </h3>
            <p className="text-sm text-muted-foreground">
              Drag and drop files here, or{' '}
              <Button
                variant="link"
                className="p-0 h-auto text-primary"
                onClick={handleButtonClick}
                disabled={disabled}
              >
                browse files
              </Button>
            </p>
          </div>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>Maximum file size: {formatFileSize(maxSize)}</p>
            <p>Maximum files: {maxFiles}</p>
            <p>
              Supported formats: ZIP, Text, Markdown, PDF, Images, Documents
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <ul className="list-disc list-inside space-y-1">
              {validationErrors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Uploaded Files List */}
      {uploadedFiles.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-medium">
            {mode === 'update' ? 'Updated Files' : 'Uploaded Files'} (
            {uploadedFiles.length})
          </h4>
          <div className="space-y-2">
            {uploadedFiles.map((uploadFile) => (
              <FileUploadItem
                key={uploadFile.id}
                uploadFile={uploadFile}
                onRemove={onFileRemove}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface FileUploadItemProps {
  uploadFile: UploadFile;
  onRemove: (fileId: string) => void;
}

function FileUploadItem({ uploadFile, onRemove }: FileUploadItemProps) {
  const { file, progress, status, error, preview } = uploadFile;

  return (
    <Card className="p-3">
      <div className="flex items-center space-x-3">
        {/* File Icon/Preview */}
        <div className="flex-shrink-0">
          {preview ? (
            <img
              src={preview}
              alt={file.name}
              className="w-12 h-12 object-cover rounded"
            />
          ) : (
            <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
              {getFileIcon(file)}
            </div>
          )}
        </div>

        {/* File Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium truncate">{file.name}</p>
            <div className="flex items-center space-x-2">
              {/* Status Badge */}
              <Badge
                variant={
                  status === 'completed'
                    ? 'default'
                    : status === 'error'
                      ? 'destructive'
                      : status === 'uploading'
                        ? 'secondary'
                        : 'outline'
                }
              >
                {status === 'completed' && <Check className="w-3 h-3 mr-1" />}
                {status === 'error' && (
                  <AlertTriangle className="w-3 h-3 mr-1" />
                )}
                {status}
              </Badge>

              {/* Remove Button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemove(uploadFile.id)}
                className="h-6 w-6 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {formatFileSize(file.size)} • {file.type}
          </p>

          {/* Progress Bar */}
          {status === 'uploading' && (
            <div className="mt-2">
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">
                {progress}% uploaded
              </p>
            </div>
          )}

          {/* Error Message */}
          {status === 'error' && error && (
            <p className="text-xs text-destructive mt-1">{error}</p>
          )}
        </div>
      </div>
    </Card>
  );
}

