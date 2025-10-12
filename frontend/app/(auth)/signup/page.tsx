'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import useAppStore from '@/lib/store';
import { Progress } from '@/components/ui/progress';

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const setUser = useAppStore((s) => s.setUser);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/');
    }
  }, [isAuthenticated, router]);

  const isValidEmail = useMemo(() => {
    // Basic RFC 5322 compliant-ish regex
    const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
    return emailRegex.test(email);
  }, [email]);

  const passwordAnalysis = useMemo(() => {
    const checks = {
      length: password.length >= 8,
      lower: /[a-z]/.test(password),
      upper: /[A-Z]/.test(password),
      number: /\d/.test(password),
      symbol: /[^A-Za-z0-9]/.test(password),
    };
    const passed = Object.values(checks).filter(Boolean).length;
    const score = Math.min(100, Math.round((passed / 5) * 100));
    const label =
      passed <= 2
        ? 'Weak'
        : passed === 3
          ? 'Medium'
          : passed === 4
            ? 'Strong'
            : 'Very strong';
    const ok = passed >= 3; // Require at least Medium
    return { checks, passed, score, label, ok };
  }, [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (!isValidEmail) {
        throw new Error('Please enter a valid email address');
      }
      if (!passwordAnalysis.ok) {
        throw new Error('Please choose a stronger password');
      }
      const res = await api.post('/api/auth/signup', { email, password, name });
      const { accessToken, user } = res.data.data;
      localStorage.setItem('auth_token', accessToken);
      setUser({
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      });
      toast({ title: 'Account created!' });
      router.push('/');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create an account</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label>Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label>Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setEmailTouched(true)}
                required
              />
              {emailTouched && !isValidEmail && (
                <div className="text-red-500 text-xs">
                  Enter a valid email address
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label>Password</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setPasswordTouched(true)}
                required
              />
              <div className="mt-1">
                <Progress value={passwordAnalysis.score} />
                <div
                  className={
                    'mt-1 text-xs ' +
                    (passwordAnalysis.passed <= 2
                      ? 'text-red-500'
                      : passwordAnalysis.passed === 3
                        ? 'text-yellow-600'
                        : 'text-green-600')
                  }
                >
                  Strength: {passwordAnalysis.label}
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                  <li
                    className={
                      passwordAnalysis.checks.length ? 'text-foreground' : ''
                    }
                  >
                    8+ characters
                  </li>
                  <li
                    className={
                      passwordAnalysis.checks.lower ? 'text-foreground' : ''
                    }
                  >
                    Lowercase letter
                  </li>
                  <li
                    className={
                      passwordAnalysis.checks.upper ? 'text-foreground' : ''
                    }
                  >
                    Uppercase letter
                  </li>
                  <li
                    className={
                      passwordAnalysis.checks.number ? 'text-foreground' : ''
                    }
                  >
                    Number
                  </li>
                  <li
                    className={
                      passwordAnalysis.checks.symbol ? 'text-foreground' : ''
                    }
                  >
                    Symbol
                  </li>
                </ul>
              </div>
            </div>
            {error && (
              <div className="text-red-500 text-sm" role="alert">
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={
                loading || !isValidEmail || !passwordAnalysis.ok || !name.trim()
              }
            >
              {loading ? 'Creating...' : 'Create account'}
            </Button>
          </form>
          <div className="my-4 text-center text-sm text-muted-foreground">
            or
          </div>
          <div className="grid grid-cols-1 gap-2">
            <Button variant="outline" disabled>
              Continue with Google (coming soon)
            </Button>
            <Button variant="outline" disabled>
              Continue with GitHub (coming soon)
            </Button>
          </div>
          <div className="mt-4 text-sm text-center">
            Already have an account?{' '}
            <Link className="underline" href="/login">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
