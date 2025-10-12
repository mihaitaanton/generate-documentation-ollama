import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

// Example store interface
interface AppState {
  // User state
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string;
  } | null;
  isAuthenticated: boolean;
  isAuthInitialized: boolean; // New: tracks if auth has been initialized

  // UI state
  theme: 'light' | 'dark';
  sidebarOpen: boolean;

  // Actions
  setUser: (user: AppState['user']) => void;
  logout: () => void;
  initializeAuth: () => Promise<void>; // New: initialize authentication
  toggleTheme: () => void;
  toggleSidebar: () => void;
}

export const useAppStore = create<AppState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        user: null,
        isAuthenticated: false,
        isAuthInitialized: false,
        theme: 'light',
        sidebarOpen: false,

        // Actions
        setUser: (user) => set({ user, isAuthenticated: !!user }),
        logout: () => set({ user: null, isAuthenticated: false }),

        // Initialize authentication by validating stored token
        initializeAuth: async () => {
          if (typeof window === 'undefined') return;

          const token = localStorage.getItem('auth_token');

          if (!token) {
            // No token - set as initialized but not authenticated
            set({
              isAuthInitialized: true,
              isAuthenticated: false,
              user: null,
            });
            return;
          }

          try {
            // Validate token by making authenticated request
            const { api } = await import('@/lib/api');
            const response = await api.get('/api/users/me');
            const userData = response.data.data;

            // Token is valid - update state
            set({
              isAuthInitialized: true,
              isAuthenticated: true,
              user: {
                id: userData.id,
                email: userData.email,
                name: userData.name,
                avatarUrl: userData.avatarUrl,
              },
            });
            console.log('🔐 Authentication initialized successfully');
          } catch (error: any) {
            // Token is invalid - clear everything
            console.log('🔐 Token validation failed during initialization');
            localStorage.removeItem('auth_token');
            set({
              isAuthInitialized: true,
              isAuthenticated: false,
              user: null,
            });
          }
        },

        toggleTheme: () =>
          set((state) => ({
            theme: state.theme === 'light' ? 'dark' : 'light',
          })),
        toggleSidebar: () =>
          set((state) => ({
            sidebarOpen: !state.sidebarOpen,
          })),
      }),
      {
        name: 'app-store', // localStorage key
        partialize: (state) => ({
          theme: state.theme,
          user: state.user,
          isAuthenticated: state.isAuthenticated,
          // Note: isAuthInitialized is intentionally NOT persisted - should reset on each app load
        }),
      }
    )
  )
);

export default useAppStore;
