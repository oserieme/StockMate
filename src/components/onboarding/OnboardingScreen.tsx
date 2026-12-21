import React, { useState } from 'react';
import { AlertCircle, LogOut, PackageCheck, Store } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BUSINESS_CATEGORIES, BusinessCategory, LIMITS } from '../../types';
import { formatReadableError } from '../../lib/firebase';
import { useToast } from '../ui/Toast';

export function OnboardingScreen() {
  const { user, createBusiness, logout } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('Provision Store');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < LIMITS.BUSINESS_NAME_MIN) {
      setError('Please enter your business name (at least 2 characters).');
      return;
    }
    setSaving(true);
    try {
      await createBusiness({
        name: name.trim(),
        category,
        phone: phone.trim(),
        address: address.trim(),
      });
      showToast('Your business workspace is ready.', 'success');
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0F624A] flex items-center justify-center">
            <PackageCheck className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">StockMate</span>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-[#EFFAF5] text-[#0F624A] flex items-center justify-center mb-5">
            <Store className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Register your first business
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
            Welcome{user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}. Tell us about
            your shop so we can create your private inventory and sales workspace in Nigerian Naira
            (₦). You can add more shops anytime.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="onboard-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Business Name
              </label>
              <input
                id="onboard-name"
                type="text"
                required
                maxLength={LIMITS.BUSINESS_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Adebayo Mini-Mart"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="onboard-cat" className="block text-xs font-medium text-slate-700 mb-1.5">
                Business Category
              </label>
              <select
                id="onboard-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="onboard-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phone Number (optional)
                </label>
                <input
                  id="onboard-phone"
                  type="tel"
                  maxLength={LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0803 000 0000"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label htmlFor="onboard-addr" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Shop Location (optional)
                </label>
                <input
                  id="onboard-addr"
                  type="text"
                  maxLength={LIMITS.ADDRESS_MAX}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Ikeja, Lagos"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-2 w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Setting up workspace...' : 'Open My Shop Dashboard'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
