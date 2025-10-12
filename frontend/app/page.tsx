'use client';

import { useState, useEffect } from 'react';
import useAppStore from '@/lib/store';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Activity,
  CreditCard,
  DownloadCloud,
  FileText,
  MessageCircle,
  GitFork,
  Plus,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  dashboardApi,
  type DashboardStat,
  type RecentActivity,
} from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

// Map icon strings to components
const iconMap = {
  GitFork,
  MessageCircle,
  Activity,
  CreditCard,
  FileText,
};

export default function DashboardPage() {
  const { isAuthenticated } = useAppStore();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStat[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>(
    []
  );
  const [visibleCount, setVisibleCount] = useState(20);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // AuthProvider handles authentication - just load data
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [statsResponse, activitiesResponse] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getRecentActivity(),
      ]);

      if (statsResponse.data.success) {
        setStats(statsResponse.data.data.stats);
      }

      if (activitiesResponse.data.success) {
        setRecentActivities(activitiesResponse.data.data.activities || []);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      toast({
        title: 'Error loading dashboard',
        description: 'Could not load dashboard data. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, User!
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening with your SmartDocs AI.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={loadDashboardData}
          disabled={loading}
          className="h-9 w-9"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {loading
          ? // Loading skeleton
            [...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-3 w-20" />
                </CardContent>
              </Card>
            ))
          : stats.map((stat) => {
              const IconComponent =
                iconMap[stat.icon as keyof typeof iconMap] || GitFork;
              return (
                <Card key={stat.title}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      {stat.title}
                    </CardTitle>
                    <IconComponent className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stat.value}</div>
                    <p className="text-xs text-muted-foreground">
                      {stat.change}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Track the latest updates and generations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              // Loading skeleton for activities
              [...Array(3)].map((_, i) => (
                <div key={i} className="flex items-start space-x-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </div>
              ))
            ) : recentActivities.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                <p className="text-sm text-muted-foreground">
                  No recent activity yet
                </p>
                <p className="text-xs text-muted-foreground">
                  Start by uploading a repository or creating a chat
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-96 overflow-auto pr-2">
                {recentActivities
                  .slice(0, visibleCount)
                  .map((activity, index) => (
                    <div
                      key={`${activity.type}-${index}`}
                      className="flex items-start space-x-3"
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>
                          {activity.user.substring(0, 1)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm">
                          <span className="font-medium">{activity.user}</span>{' '}
                          {activity.action}{' '}
                          <span className="font-semibold text-primary">
                            {activity.subject}
                          </span>
                          .
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {activity.time}
                        </p>
                      </div>
                    </div>
                  ))}
                {recentActivities.length > visibleCount && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setVisibleCount((c) => c + 20)}
                    >
                      Load more
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Get started with common tasks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full justify-start" asChild>
              <Link href="/repositories">
                <Plus className="mr-2 h-4 w-4" /> Add Repository
              </Link>
            </Button>
            <Button
              className="w-full justify-start"
              variant="secondary"
              asChild
            >
              <Link href="/chat">
                <MessageCircle className="mr-2 h-4 w-4" /> Start Chat
              </Link>
            </Button>
            <Button className="w-full justify-start" variant="outline" asChild>
              <Link href="/documentation">
                <FileText className="mr-2 h-4 w-4" /> View Docs
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
