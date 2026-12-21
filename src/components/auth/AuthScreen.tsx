import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, PackageCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatAuthError } from '../../lib/firebase';
import { LIMITS } from '../../types';

const HERO_IMAGE = '/src/assets/images/stockmate_shop_hero_1797768323517.jpg';

export function AuthScreen() {
  const { signInWithGoogle, signInWithEmail, registerWithEmail } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        await registerWithEmail(name, trimmedEmail, password);
      } else {
        await signInWithEmail(trimmedEmail, password);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid lg:grid-cols-2 items-stretch">
      {/* Left editorial shop panel */}
      <div className="relative hidden lg:flex flex-col justify-between bg-[#0C4F3C] overflow-hidden min-h-screen">
        {!imgFailed && (
          <img
            src={HERO_IMAGE}
            alt="Organized modern provision store interior with neatly stocked shelves"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#082B21]/92 via-[#0A3629]/45 to-[#082B21]/55"
          aria-hidden="true"
        />

        <div className="relative z-10 p-10 flex items-center gap-2.5 text-white">
          <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <PackageCheck className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-semibold tracking-tight whitespace-nowrap">StockMate</span>
        </div>

        <div className="relative z-10 p-10 max-w-lg text-white">
          <h1
            className="text-4xl font-semibold leading-[1.15] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Clear stock counts and daily sales for every shop you run.
          </h1>
          <p className="mt-4 text-[15px] text-white/85 leading-relaxed">
            Built for provision stores, mini-marts, and retail counters across Nigeria. Record
            incoming goods, ring up customers in Naira, and see your real gross profit at a glance.
          </p>
          <div className="mt-8 pt-6 border-t border-white/20 flex items-center gap-6 text-xs text-white/80">
            <span>Multi-business workspaces</span>
            <span aria-hidden="true">·</span>
            <span>Private owner records</span>
            <span aria-hidden="true">·</span>
            <span>Live stock deduction</span>
          </div>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10 lg:p-16 bg-white lg:bg-[#F8FAFC]">
        <div className="w-full max-w-[420px]">
          <div className="flex items-center gap-2.5 lg:hidden mb-8">
            <div className="w-9 h-9 rounded-lg bg-[#0F624A] flex items-center justify-center">
              <PackageCheck className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-slate-900">StockMate</span>
          </div>

          <div className="lg:bg-white lg:border lg:border-slate-200 lg:rounded-xl lg:p-8">
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {mode === 'login' ? 'Sign in to your shop' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'login'
                ? 'Manage inventory, record sales, and track daily profit.'
                : 'Start tracking your business stock and sales in minutes.'}
            </p>

            {/* Interactive mode switch tabs */}
            <div className="mt-6 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleLoading || loading}
              className="mt-5 w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">or use email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={LIMITS.DISPLAY_NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Chinedu Okafor"
                    autoComplete="name"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  maxLength={LIMITS.EMAIL_MAX}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourshop.com"
                  autoComplete="email"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
              >
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </div>
          <p className="mt-5 text-center text-xs text-slate-500">
            Every business account is isolated and protected by owner-only access rules.
          </p>
        </div>
      </div>
    </div>
  );
}
