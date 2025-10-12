'use client';

import React, { useEffect, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import useAppStore from '@/lib/store';
import { useSocket } from '@/hooks/useSocket';

// Loading component for initial auth check
function AuthLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const pathname = usePathname();
  const { isAuthInitialized, isAuthenticated, initializeAuth } = useAppStore();
  const { connect, connected } = useSocket();

  // Initialize auth on app startup
  useEffect(() => {
    if (!isAuthInitialized) {
      initializeAuth();
    }
  }, [isAuthInitialized, initializeAuth]);

  // Connect socket when user is authenticated
  useEffect(() => {
    if (isAuthenticated && !connected && isAuthInitialized) {
      console.log('🔌 Connecting socket for authenticated user');
      connect();
    }
  }, [isAuthenticated, connected, connect, isAuthInitialized]);

  // Show loading screen while auth is initializing
  if (!isAuthInitialized) {
    return <AuthLoadingScreen />;
  }

  // Auth pages - always show regardless of auth state
  const authPages = [
    '/login',
    '/signup',
    '/password-reset',
    '/password-reset/confirm',
  ];
  if (authPages.includes(pathname)) {
    return <>{children}</>;
  }

  // Protected pages - redirect to login if not authenticated
  if (!isAuthenticated) {
    // Instead of immediate redirect, show login page content
    // This prevents the flash and lets the login page handle the redirect
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    return <AuthLoadingScreen />;
  }

  // User is authenticated and auth is initialized - show protected content
  return <>{children}</>;
}
