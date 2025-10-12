'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  BotMessageSquare,
  LayoutDashboard,
  GitFork,
  FileText,
  MessageSquare,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from 'next-themes';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import useAppStore from '@/lib/store';
import api from '@/lib/api';
import { API_BASE_URL } from '@/lib/utils';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/repositories', label: 'Repositories', icon: GitFork },
  { href: '/documentation', label: 'Documentation', icon: FileText },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
];

export default function MainHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { setTheme, theme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const user = useAppStore((s) => s.user);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const logout = useAppStore((s) => s.logout);
  const setUser = useAppStore((s) => s.setUser);

  const onLogout = async () => {
    try {
      await api.post('/api/auth/logout', {});
    } catch (error) {
      // Ignore logout API errors - still proceed with local cleanup
      console.log('Logout API call failed, but continuing with local cleanup');
    }
    localStorage.removeItem('auth_token');
    logout();

    // Force navigation to login to prevent any cached state issues
    window.location.href = '/login';
  };

  // Socket connection is now handled by AuthProvider
  // No need for authentication initialization here

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 max-w-screen-2xl items-center">
        <Link href="/" className="mr-6 flex items-center space-x-2">
          <BotMessageSquare className="h-6 w-6 text-primary" />
          <span className="font-bold sm:inline-block">SmartDocs AI</span>
        </Link>

        {/* Desktop Navigation - Only show for authenticated users */}
        {isAuthenticated && (
          <nav className="hidden flex-1 gap-6 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'text-sm font-medium transition-colors hover:text-primary',
                  pathname === item.href
                    ? 'text-primary'
                    : 'text-muted-foreground'
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Mobile Navigation - Only show for authenticated users */}
        {isAuthenticated && (
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] sm:w-[400px]">
              <nav className="flex flex-col gap-4">
                <div className="flex items-center space-x-2 pb-4">
                  <BotMessageSquare className="h-6 w-6 text-primary" />
                  <span className="font-bold">SmartDocs AI</span>
                </div>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-primary hover:bg-accent',
                        pathname === item.href
                          ? 'text-primary bg-accent'
                          : 'text-muted-foreground'
                      )}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}

                {/* Mobile User Actions */}
                {isAuthenticated && (
                  <>
                    <div className="border-t pt-4 mt-4">
                      <Link
                        href="/account"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-primary hover:bg-accent text-muted-foreground"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <Avatar className="h-4 w-4">
                          <AvatarImage
                            src={((): string => {
                              const src = (user as any)?.avatarUrl as
                                | string
                                | undefined;
                              if (!src)
                                return '/placeholder.svg?width=16&height=16';
                              if (src.startsWith('http')) return src;
                              if (src.startsWith('/static/'))
                                return `${API_BASE_URL}${src}`;
                              return src;
                            })()}
                            alt={user?.email || 'user'}
                          />
                          <AvatarFallback className="text-xs">
                            {(user?.name || user?.email || 'SD')
                              .slice(0, 2)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        Account Settings
                      </Link>
                      <Button
                        variant="ghost"
                        className="w-full justify-start gap-3 px-3 py-2 text-sm font-medium text-muted-foreground hover:text-primary hover:bg-accent"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLogout();
                        }}
                      >
                        Log out
                      </Button>
                    </div>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        )}

        <div className="flex flex-1 items-center justify-end space-x-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label="Toggle theme"
          >
            <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
          {isAuthenticated ? (
            <>
              <NotificationDropdown />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 rounded-full"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={((): string => {
                          const src = (user as any)?.avatarUrl as
                            | string
                            | undefined;
                          if (!src)
                            return '/placeholder.svg?width=32&height=32';
                          if (src.startsWith('http')) return src;
                          if (src.startsWith('/static/'))
                            return `${API_BASE_URL}${src}`;
                          return src;
                        })()}
                        alt={user?.email || 'user'}
                      />
                      <AvatarFallback>
                        {(user?.name || user?.email || 'SD')
                          .slice(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/account">Account Settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onLogout}>
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Button asChild variant="outline">
              <Link href="/login">Log in</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
