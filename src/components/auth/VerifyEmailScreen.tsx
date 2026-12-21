import React, { useState } from 'react';
import { LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatAuthError } from '../../lib/firebase';
import { useToast } from '../ui/Toast';

export function VerifyEmailScreen() {
  const { user, resendVerification, refreshVerification, logout } = useAuth();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const ok = await refreshVerification();
      if (ok) {
        showToast('Email verified. Welcome to StockMate.', 'success');
      } else {
        showToast('Email is not verified yet. Please click the link sent to your inbox.', 'info');
      }
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await resendVerification();
      showToast('A fresh verification link has been sent to your email.', 'success');
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#EFFAF5] text-[#0F624A] flex items-center justify-center mb-5">
          <MailCheck className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Verify your email address</h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          We sent a verification link to{' '}
          <span className="font-medium text-slate-900">{user?.email}</span>. Click the link to
          securely activate your StockMate workspace.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking status...' : "I've verified — Continue"}
          </button>
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="w-full px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {resending ? 'Sending link...' : 'Resend verification email'}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 py-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out and use another account
          </button>
        </div>
      </div>
    </div>
  );
}
