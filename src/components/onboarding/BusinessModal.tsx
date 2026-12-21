import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { BUSINESS_CATEGORIES, Business, BusinessCategory, BusinessFormInput, LIMITS } from '../../types';
import { Modal } from '../ui/Modal';
import { formatReadableError } from '../../lib/firebase';

interface BusinessModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: BusinessFormInput) => Promise<void>;
  initial?: Business | null;
}

export function BusinessModal({ open, onClose, onSubmit, initial }: BusinessModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('Provision Store');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '');
      setCategory(initial?.category ?? 'Provision Store');
      setPhone(initial?.phone ?? '');
      setAddress(initial?.address ?? '');
      setError(null);
    }
  }, [open, initial]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < LIMITS.BUSINESS_NAME_MIN) {
      setError('Business name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), category, phone: phone.trim(), address: address.trim() });
      onClose();
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Business Profile' : 'Register New Business'}
      subtitle="All products, inventory records, and sales are isolated to this business."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="biz-name" className="block text-xs font-medium text-slate-700 mb-1.5">
            Business Name
          </label>
          <input
            id="biz-name"
            type="text"
            required
            maxLength={LIMITS.BUSINESS_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mama Nkechi Provision Store"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="biz-category" className="block text-xs font-medium text-slate-700 mb-1.5">
            Business Category
          </label>
          <select
            id="biz-category"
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
            <label htmlFor="biz-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
              Phone Number (optional)
            </label>
            <input
              id="biz-phone"
              type="tel"
              maxLength={LIMITS.PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0803 000 0000"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label htmlFor="biz-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
              Currency
            </label>
            <input
              id="biz-currency"
              type="text"
              readOnly
              value="Nigerian Naira (₦ · NGN)"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="biz-address" className="block text-xs font-medium text-slate-700 mb-1.5">
            Shop Address (optional)
          </label>
          <input
            id="biz-address"
            type="text"
            maxLength={LIMITS.ADDRESS_MAX}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. 14 Bode Thomas St, Surulere, Lagos"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : initial ? 'Save Changes' : 'Create Business'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
