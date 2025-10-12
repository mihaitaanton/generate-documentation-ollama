import axios from 'axios';
import { API_BASE_URL } from './utils';

// Create axios instance with default config
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized access
      localStorage.removeItem('auth_token');
      if (typeof window !== 'undefined') {
        const path = window.location.pathname;
        const authPaths = [
          '/login',
          '/signup',
          '/password-reset',
          '/password-reset/confirm',
        ];
        // Avoid redirect loops on auth pages; let pages handle and show errors
        if (!authPaths.includes(path)) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// Types
export interface Repository {
  id: string;
  name: string;
  description?: string;
  url?: string;
  type: string;
  language?: string;
  size?: number;
  lastSync?: string;
  isActive: boolean;
  status?: string; // 'ready' | 'scanning' | 'processing' | 'extracting' | 'error'
  createdAt: string;
  updatedAt: string;
  extractedFiles?: number;
  extractPath?: string;
}

export interface RepositoryDetails {
  totalSize: number;
  totalFiles: number;
  totalBranches: number;
  recentActivity: Array<{
    message: string;
    timestamp: string;
  }>;
  recentActivityTotal?: number;
  chats: Array<{
    id: string;
    title?: string;
    createdAt: string;
    messagesCount: number;
  }>;
}

export interface Message {
  id: string;
  chatId: string;
  content: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  createdAt: string;
}

export interface Chat {
  id: string;
  title?: string;
  repositoryId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  repository?: Repository;
  messages?: Message[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

// Repository API
export const repositoryApi = {
  getAll: (params?: { search?: string; language?: string; type?: string }) =>
    api.get<ApiResponse<Repository[]>>('/api/repositories', { params }),

  getById: (id: string) =>
    api.get<ApiResponse<Repository>>(`/api/repositories/${id}`),

  getDetails: (id: string, params?: { offset?: number; limit?: number }) =>
    api.get<ApiResponse<RepositoryDetails>>(`/api/repositories/${id}/details`, {
      params,
    }),

  create: (data: {
    name: string;
    description?: string;
    type?: 'github' | 'bitbucket' | 'local';
    language?: string;
    file?: File;
    documentationTypes?: Record<string, boolean>;
  }) => {
    const formData = new FormData();
    formData.append('name', data.name);
    if (data.description) formData.append('description', data.description);
    if (data.type) formData.append('type', data.type);
    if (data.language) formData.append('language', data.language);
    if (data.documentationTypes)
      formData.append(
        'documentationTypes',
        JSON.stringify(data.documentationTypes)
      );
    if (data.file) formData.append('file', data.file);

    return api.post<ApiResponse<Repository>>('/api/repositories', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 120000, // 2 minutes timeout for repository creation (may include malware scan time)
    });
  },

  delete: (id: string) =>
    api.delete<ApiResponse<{ message: string; deletedChats: number }>>(
      `/api/repositories/${id}`
    ),

  // Update local repository (re-upload ZIP) and queue docs
  updateLocal: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.put<ApiResponse<{ message: string }>>(
      `/api/repositories/${id}/update`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000, // 2 minutes timeout for repository updates (malware scan takes time)
      }
    );
  },

  // Documentation methods
  getDocs: (repoId: string) =>
    api.get<ApiResponse<{ docs: Documentation[]; pending: PendingDoc[] }>>(
      `/api/repositories/${repoId}/docs`
    ),

  processPending: (repoId: string) =>
    api.post<ApiResponse<{ message: string }>>(
      `/api/repositories/${repoId}/process-pending`,
      {}
    ),

  updateDoc: (repoId: string, docId: string, data: { content: string }) =>
    api.put<ApiResponse<Documentation>>(
      `/api/repositories/${repoId}/docs/${docId}`,
      data
    ),

  deleteDoc: (repoId: string, docId: string) =>
    api.delete<ApiResponse<void>>(`/api/repositories/${repoId}/docs/${docId}`),

  exportDoc: (repoId: string, docId: string, format: string) =>
    api.get(`/api/repositories/${repoId}/docs/${docId}/export/${format}`, {
      responseType: 'blob',
    }),
};

// Documentation type
export interface Documentation {
  id: string;
  repositoryId: string;
  type: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface PendingDoc {
  id: string;
  repositoryId: string;
  type: string;
  status: string; // pending | in-progress | done | failed
  createdAt: string;
  updatedAt: string;
}

// Chat API
export const chatApi = {
  getAll: () => api.get<ApiResponse<Chat[]>>('/api/chats'),

  getById: (id: string) => api.get<ApiResponse<Chat>>(`/api/chats/${id}`),

  create: (data: { title?: string; repositoryId?: string }) =>
    api.post<ApiResponse<Chat>>('/api/chats', data),

  delete: (id: string) => api.delete<ApiResponse<void>>(`/api/chats/${id}`),

  addMessage: (
    chatId: string,
    data: { content: string; role?: 'USER' | 'ASSISTANT' }
  ) => api.post<ApiResponse<Message>>(`/api/chats/${chatId}/messages`, data),
};

// Dashboard API
export const dashboardApi = {
  getStats: () =>
    api.get<ApiResponse<{ stats: DashboardStat[] }>>('/api/dashboard/stats'),
  getRecentActivity: () =>
    api.get<ApiResponse<{ activities: RecentActivity[] }>>(
      '/api/dashboard/recent-activity'
    ),
};

// AI API
export const aiApi = {
  health: () => api.get<ApiResponse<{ status: string }>>('/api/ai/health'),
};

// User API
export const userApi = {
  getProfile: () =>
    api.get<
      ApiResponse<{
        id: string;
        email: string;
        name?: string;
        avatarUrl?: string;
        maxUploadSize: number;
      }>
    >('/api/users/me'),
  getUploadLimits: () =>
    api.get<
      ApiResponse<{
        defaultLimitBytes: number;
        defaultLimitMB: number;
        maxLimitBytes: number;
        maxLimitMB: number;
      }>
    >('/api/users/upload-limits'),
};

// Export API
export const exportApi = {
  exportMarkdown: (
    docId: string,
    options?: {
      includeMetadata?: boolean;
      includeToc?: boolean;
      template?: string;
    }
  ) =>
    api.post<
      ApiResponse<{
        downloadToken: string;
        fileName: string;
        metadata: any;
        expiresIn: string;
        maxDownloads: number;
      }>
    >(`/api/exports/markdown/${docId}`, options),

  exportPDF: (
    docId: string,
    options?: {
      includeMetadata?: boolean;
      includeToc?: boolean;
      template?: string;
    }
  ) =>
    api.post<
      ApiResponse<{
        downloadToken: string;
        fileName: string;
        metadata: any;
        expiresIn: string;
        maxDownloads: number;
      }>
    >(`/api/exports/pdf/${docId}`, options),

  download: (token: string) =>
    api.get(`/api/exports/download/${token}`, {
      responseType: 'blob',
    }),

  getTemplates: () =>
    api.get<
      ApiResponse<
        Array<{
          id: string;
          name: string;
          description: string;
          preview: string;
        }>
      >
    >('/api/exports/templates'),
};

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post<ApiResponse<{ accessToken: string; user: any }>>(
      '/api/auth/login',
      { email, password }
    ),
  signup: (email: string, password: string, name?: string) =>
    api.post<ApiResponse<{ accessToken: string; user: any }>>(
      '/api/auth/signup',
      { email, password, name }
    ),
  refresh: () =>
    api.post<ApiResponse<{ accessToken: string }>>('/api/auth/refresh', {}),
  logout: () =>
    api.post<ApiResponse<{ message: string }>>('/api/auth/logout', {}),
  requestPasswordReset: (email: string) =>
    api.post<ApiResponse<{ sent: boolean }>>(
      '/api/auth/password/request-reset',
      { email }
    ),
  resetPassword: (token: string, password: string) =>
    api.post<ApiResponse<{ reset: boolean }>>('/api/auth/password/reset', {
      token,
      password,
    }),
};

// Dashboard types
export interface DashboardStat {
  title: string;
  value: string;
  icon: string;
  change: string;
}

export interface RecentActivity {
  user: string;
  action: string;
  subject: string;
  time: string;
  type: string;
}

// Notification types
export enum NotificationType {
  DOCUMENT_GENERATION_STARTED = 'DOCUMENT_GENERATION_STARTED',
  DOCUMENT_GENERATION_COMPLETED = 'DOCUMENT_GENERATION_COMPLETED',
  DOCUMENT_GENERATION_FAILED = 'DOCUMENT_GENERATION_FAILED',
  REPOSITORY_UPLOADED = 'REPOSITORY_UPLOADED',
  REPOSITORY_SYNC_COMPLETED = 'REPOSITORY_SYNC_COMPLETED',
  REPOSITORY_SYNC_FAILED = 'REPOSITORY_SYNC_FAILED',
  EXPORT_COMPLETED = 'EXPORT_COMPLETED',
  EXPORT_FAILED = 'EXPORT_FAILED',
  PROFILE_UPDATED = 'PROFILE_UPDATED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  EMAIL_UPDATED = 'EMAIL_UPDATED',
  CHAT_MESSAGE_RECEIVED = 'CHAT_MESSAGE_RECEIVED',
  SYSTEM_MAINTENANCE = 'SYSTEM_MAINTENANCE',
  ACCOUNT_SECURITY_ALERT = 'ACCOUNT_SECURITY_ALERT',
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  repositoryId?: string;
  repository?: Repository;
  documentId?: string;
  chatId?: string;
  chat?: Chat;
  isRead: boolean;
  actionUrl?: string;
  metadata?: any;
  createdAt: string;
  expiresAt?: string;
}

export interface NotificationFilters {
  isRead?: boolean;
  type?: NotificationType;
  repositoryId?: string;
  chatId?: string;
  limit?: number;
  offset?: number;
}

export interface NotificationData {
  notifications: Notification[];
  unreadCount: number;
  total: number;
}

// Notification API
export const notificationApi = {
  getAll: (filters?: NotificationFilters) =>
    api.get<ApiResponse<NotificationData>>('/api/notifications', {
      params: filters,
    }),

  getUnreadCount: () =>
    api.get<ApiResponse<{ unreadCount: number }>>(
      '/api/notifications/unread-count'
    ),

  markAsRead: (notificationIds: string[]) =>
    api.put<ApiResponse<{ message: string }>>('/api/notifications/mark-read', {
      notificationIds,
    }),

  markAllAsRead: () =>
    api.put<ApiResponse<{ message: string }>>(
      '/api/notifications/mark-all-read'
    ),

  delete: (notificationIds: string[]) =>
    api.delete<ApiResponse<{ message: string }>>('/api/notifications', {
      data: { notificationIds },
    }),

  // Development only
  createTest: () =>
    api.post<ApiResponse<Notification[]>>('/api/notifications/test'),
};

export default api;
