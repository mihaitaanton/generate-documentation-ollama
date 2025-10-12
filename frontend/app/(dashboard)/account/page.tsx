'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import api from '@/lib/api';
import useAppStore from '@/lib/store';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { API_BASE_URL, cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface UserProfile {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

const emailSchema = z.string().email();
const nameSchema = z
  .string()
  .min(2, 'Name is too short')
  .max(80, 'Name is too long');
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password required'),
    newPassword: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[a-z]/, 'Lowercase required')
      .regex(/[A-Z]/, 'Uppercase required')
      .regex(/\d/, 'Number required')
      .regex(/[^A-Za-z0-9]/, 'Symbol required'),
    confirmNewPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'Passwords do not match',
  });

export default function AccountSettingsPage() {
  const setUser = useAppStore((s) => s.setUser);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  // Forms
  const detailsForm = useForm<{ name: string; email: string }>({
    resolver: zodResolver(z.object({ name: nameSchema, email: emailSchema })),
    defaultValues: { name: '', email: '' },
    mode: 'onChange',
  });
  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/users/me');
        const u = res.data.data as UserProfile;
        setProfile(u);
        detailsForm.reset({ name: u.name || '', email: u.email });
      } catch (e: any) {
        setError(e?.response?.data?.error || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSaveDetails = detailsForm.handleSubmit(async (values) => {
    setError(null);
    try {
      const res = await api.put('/api/users/me', values);
      const u = res.data.data as UserProfile;
      setProfile(u);
      setUser({
        id: u.id,
        email: u.email,
        name: u.name,
        avatarUrl: u.avatarUrl,
      });
      toast({ title: 'Profile updated' });
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to save');
    }
  });

  const onChangePassword = passwordForm.handleSubmit(async (values) => {
    setError(null);
    try {
      await api.post('/api/users/me/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast({ title: 'Password updated' });
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to change password');
    }
  });

  const onDrop = useCallback(
    async (files: FileList | File[]) => {
      const file = (files as any)[0] as File | undefined;
      if (!file) return;
      setAvatarPreview(URL.createObjectURL(file));
      setUploading(true);
      setError(null);
      try {
        const form = new FormData();
        form.append('avatar', file);
        const res = await api.post('/api/users/me/avatar', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const u = res.data.data as UserProfile;
        setProfile(u);
        setUser({
          id: u.id,
          email: u.email,
          name: u.name,
          avatarUrl: u.avatarUrl,
        });
        setAvatarPreview(null);
        toast({ title: 'Avatar updated' });
      } catch (e: any) {
        setError(e?.response?.data?.error || 'Failed to upload');
        setAvatarPreview(null);
      } finally {
        setUploading(false);
      }
    },
    [setUser]
  );

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onDrop(e.target.files);
    }
  };

  const avatarSrc = useMemo(() => {
    const src = avatarPreview || profile?.avatarUrl;
    if (!src) return '/placeholder.svg?width=32&height=32';
    if (src.startsWith('http')) return src;
    if (src.startsWith('/static/')) return `${API_BASE_URL}${src}`;
    return src;
  }, [avatarPreview, profile?.avatarUrl]);

  if (loading) return <div className="p-8">Loading account...</div>;
  if (!profile) return <div className="p-8">No profile</div>;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Avatar</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                'group relative flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center',
                uploading ? 'opacity-70' : 'hover:bg-muted/40'
              )}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onDrop(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Avatar className="h-24 w-24">
                <AvatarImage src={avatarSrc} alt={profile.email || 'avatar'} />
                <AvatarFallback>
                  {(profile.name || profile.email || 'SD')
                    .slice(0, 2)
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="mt-3 text-sm text-muted-foreground">
                {uploading
                  ? 'Uploading...'
                  : 'Drag and drop an image, or click to upload'}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onFileChange}
              />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                Choose image
              </Button>
              <div className="text-xs text-muted-foreground text-right">
                PNG, JPG, GIF, WEBP up to 5MB
                <br />
                Recommended 256×256+
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && <div className="text-sm text-red-500">{error}</div>}

            <Form {...(detailsForm as any)}>
              <form
                onSubmit={onSaveDetails}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <FormField
                  control={detailsForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={detailsForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="md:col-span-2 flex justify-end">
                  <Button
                    type="submit"
                    disabled={
                      !detailsForm.formState.isValid ||
                      detailsForm.formState.isSubmitting
                    }
                  >
                    {detailsForm.formState.isSubmitting
                      ? 'Saving...'
                      : 'Save details'}
                  </Button>
                </div>
              </form>
            </Form>

            <div className="pt-2">
              <h3 className="mb-2 text-base font-semibold">Change Password</h3>
              <Form {...(passwordForm as any)}>
                <form
                  onSubmit={onChangePassword}
                  className="grid grid-cols-1 gap-4 md:grid-cols-3"
                >
                  <FormField
                    control={passwordForm.control}
                    name="currentPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormDescription>
                          At least 8 chars, with upper, lower, number, and
                          symbol.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
                    name="confirmNewPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirm new password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="md:col-span-3 flex justify-end">
                    <Button
                      type="submit"
                      disabled={
                        !passwordForm.formState.isValid ||
                        passwordForm.formState.isSubmitting
                      }
                    >
                      {passwordForm.formState.isSubmitting
                        ? 'Updating...'
                        : 'Update password'}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
