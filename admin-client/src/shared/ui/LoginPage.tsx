import React, { useState } from 'react';
import { Lock, UserRound, AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { authApi } from '@/shared/api';
import { AdminUser } from '@/types';

export interface LoginPageProps {
  onLoginSuccess: (user: AdminUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await authApi.login(username, password);
      if (res.success) {
        onLoginSuccess(res.user);
      } else {
        setError('Wrong email or password.');
      }
    } catch {
      setError('Wrong email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="w-full max-w-md surface border border-edge rounded-2xl p-7 sm:p-9 shadow-modal relative z-10 animate-fade-in-up">
        {/* Header with Crest */}
        <div className="text-center mb-8 space-y-3">
          <picture className="flex items-center justify-center mb-2">
            <source srcSet="/admin/elite-logo.webp" type="image/webp" />
            <img
              src="/admin/elite-logo.png"
              alt="ELITE"
              className="w-16 h-16 object-contain mx-auto transition-transform duration-quick hover:scale-105"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.endsWith('/elite-logo.png')) {
                  target.src = '/elite-logo.png';
                }
              }}
            />
          </picture>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display tracking-tight">
              Admin Sign In
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary mt-1">
              Department of Information Technology · Organizer Console
            </p>
          </div>
        </div>

        {error && (
          <div
            className="mb-5 p-3.5 rounded-xl bg-status-rejected/10 border border-status-rejected/30 text-status-rejected text-xs flex items-center gap-2.5"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-status-rejected" aria-hidden="true" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="username" className="text-xs font-semibold text-ink block">
              Organizer Username or Email
            </label>
            <div className="relative">
              <UserRound
                className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="username"
                type="text"
                placeholder="admin@sasi.ac.in"
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="input pl-10 min-h-[44px] text-sm w-full"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-semibold text-ink block">
              Password
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="input pl-10 pr-11 min-h-[44px] text-sm w-full"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink transition-colors cursor-pointer rounded-lg"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary mt-2 w-full min-h-[44px] px-4 py-3 flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
            aria-busy={loading}
          >
            {loading ? (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
            ) : (
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            )}
            <span className="font-semibold">{loading ? 'Signing in…' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-8 pt-4 border-t border-edge text-center text-xs text-ink-muted flex flex-col items-center gap-0.5">
          <span className="font-semibold text-ink-secondary">SASI Institute of Technology & Engineering</span>
          <span>Autonomous · Accredited by NAAC with &apos;A&apos; Grade</span>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
