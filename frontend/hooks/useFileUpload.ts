'use client';

import { useState, useCallback, useRef } from 'react';
import { api } from '@/lib/api';
import { UploadFile } from '@/components/upload/FileUploadZone';

export interface FileUploadOptions {
  endpoint?: string;
  repositoryId?: string;
  onProgress?: (fileId: string, progress: number) => void;
  onComplete?: (fileId: string, response: any) => void;
  onError?: (fileId: string, error: string) => void;
  onAllComplete?: (results: FileUploadResult[]) => void;
}

export interface FileUploadResult {
  fileId: string;
  success: boolean;
  data?: any;
  error?: string;
}

export function useFileUpload(options: FileUploadOptions = {}) {
  const [uploadedFiles, setUploadedFiles] = useState<UploadFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  const generateFileId = () => Math.random().toString(36).substr(2, 9);

  const uploadFile = useCallback(
    async (
      file: File,
      fileId: string,
      uploadOptions: FileUploadOptions = {}
    ): Promise<FileUploadResult> => {
      const endpoint =
        uploadOptions.endpoint || options.endpoint || '/api/files/upload';
      const abortController = new AbortController();
      abortControllersRef.current.set(fileId, abortController);

      return new Promise((resolve) => {
        const formData = new FormData();
        formData.append('file', file);

        if (uploadOptions.repositoryId || options.repositoryId) {
          formData.append(
            'repositoryId',
            uploadOptions.repositoryId || options.repositoryId!
          );
        }

        // Create XMLHttpRequest for progress tracking
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);

            setUploadedFiles((prev) =>
              prev.map((f) =>
                f.id === fileId
                  ? { ...f, progress, status: 'uploading' as const }
                  : f
              )
            );

            if (uploadOptions.onProgress || options.onProgress) {
              (uploadOptions.onProgress || options.onProgress)!(
                fileId,
                progress
              );
            }
          }
        });

        xhr.addEventListener('load', () => {
          abortControllersRef.current.delete(fileId);

          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const response = JSON.parse(xhr.responseText);

              setUploadedFiles((prev) =>
                prev.map((f) =>
                  f.id === fileId
                    ? {
                        ...f,
                        progress: 100,
                        status: 'completed' as const,
                        url: response.url || response.file?.url,
                      }
                    : f
                )
              );

              if (uploadOptions.onComplete || options.onComplete) {
                (uploadOptions.onComplete || options.onComplete)!(
                  fileId,
                  response
                );
              }

              resolve({ fileId, success: true, data: response });
            } catch (error) {
              const errorMessage = 'Invalid response format';
              setUploadedFiles((prev) =>
                prev.map((f) =>
                  f.id === fileId
                    ? { ...f, status: 'error' as const, error: errorMessage }
                    : f
                )
              );

              if (uploadOptions.onError || options.onError) {
                (uploadOptions.onError || options.onError)!(
                  fileId,
                  errorMessage
                );
              }

              resolve({ fileId, success: false, error: errorMessage });
            }
          } else {
            let errorMessage = `Upload failed (${xhr.status})`;
            try {
              const errorResponse = JSON.parse(xhr.responseText);
              errorMessage = errorResponse.message || errorMessage;
            } catch {
              // Use default error message
            }

            setUploadedFiles((prev) =>
              prev.map((f) =>
                f.id === fileId
                  ? { ...f, status: 'error' as const, error: errorMessage }
                  : f
              )
            );

            if (uploadOptions.onError || options.onError) {
              (uploadOptions.onError || options.onError)!(fileId, errorMessage);
            }

            resolve({ fileId, success: false, error: errorMessage });
          }
        });

        xhr.addEventListener('error', () => {
          abortControllersRef.current.delete(fileId);
          const errorMessage = 'Network error occurred';

          setUploadedFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? { ...f, status: 'error' as const, error: errorMessage }
                : f
            )
          );

          if (uploadOptions.onError || options.onError) {
            (uploadOptions.onError || options.onError)!(fileId, errorMessage);
          }

          resolve({ fileId, success: false, error: errorMessage });
        });

        xhr.addEventListener('abort', () => {
          abortControllersRef.current.delete(fileId);
          const errorMessage = 'Upload cancelled';

          setUploadedFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? { ...f, status: 'error' as const, error: errorMessage }
                : f
            )
          );

          resolve({ fileId, success: false, error: errorMessage });
        });

        // Setup abort handling
        abortController.signal.addEventListener('abort', () => {
          xhr.abort();
        });

        xhr.open('POST', endpoint);

        // Add authorization header if available
        const token = localStorage.getItem('token');
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }

        xhr.send(formData);
      });
    },
    [options]
  );

  const handleFilesUpload = useCallback(
    async (files: File[], uploadOptions: FileUploadOptions = {}) => {
      setIsUploading(true);

      // Generate preview for image files
      const filesWithPreviews = await Promise.all(
        files.map(async (file) => {
          const fileId = generateFileId();
          let preview: string | undefined;

          if (file.type.startsWith('image/')) {
            preview = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = () => resolve('');
              reader.readAsDataURL(file);
            });
          }

          return {
            id: fileId,
            file,
            progress: 0,
            status: 'pending' as const,
            preview,
          };
        })
      );

      // Add files to state
      setUploadedFiles((prev) => [...prev, ...filesWithPreviews]);

      // Upload files concurrently
      const uploadPromises = filesWithPreviews.map(({ id, file }) =>
        uploadFile(file, id, uploadOptions)
      );

      try {
        const results = await Promise.all(uploadPromises);

        if (uploadOptions.onAllComplete || options.onAllComplete) {
          (uploadOptions.onAllComplete || options.onAllComplete)!(results);
        }

        return results;
      } finally {
        setIsUploading(false);
      }
    },
    [uploadFile, options]
  );

  const removeFile = useCallback((fileId: string) => {
    // Cancel upload if in progress
    const abortController = abortControllersRef.current.get(fileId);
    if (abortController) {
      abortController.abort();
      abortControllersRef.current.delete(fileId);
    }

    // Remove from state
    setUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
  }, []);

  const cancelAllUploads = useCallback(() => {
    // Cancel all active uploads
    abortControllersRef.current.forEach((controller) => {
      controller.abort();
    });
    abortControllersRef.current.clear();

    // Reset uploading state
    setIsUploading(false);

    // Mark all pending/uploading files as cancelled
    setUploadedFiles((prev) =>
      prev.map((f) =>
        f.status === 'pending' || f.status === 'uploading'
          ? { ...f, status: 'error' as const, error: 'Upload cancelled' }
          : f
      )
    );
  }, []);

  const clearFiles = useCallback(() => {
    cancelAllUploads();
    setUploadedFiles([]);
  }, [cancelAllUploads]);

  const retryFile = useCallback(
    async (fileId: string, uploadOptions: FileUploadOptions = {}) => {
      const file = uploadedFiles.find((f) => f.id === fileId);
      if (!file) return;

      // Reset file status
      setUploadedFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? {
                ...f,
                status: 'pending' as const,
                error: undefined,
                progress: 0,
              }
            : f
        )
      );

      // Retry upload
      return await uploadFile(file.file, fileId, uploadOptions);
    },
    [uploadedFiles, uploadFile]
  );

  return {
    uploadedFiles,
    isUploading,
    uploadFiles: handleFilesUpload,
    removeFile,
    cancelAllUploads,
    clearFiles,
    retryFile,
  };
}

