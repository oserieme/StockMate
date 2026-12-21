import React, { useState } from 'react';
import { Pencil, Plus, Store, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Business } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/Toast';
import { formatReadableError } from '../../lib/firebase';

interface SettingsViewProps {
  onNewBusiness: () => void;
  onEditBusiness: (business: Business) => void;
}

export function SettingsView({ onNewBusiness, onEditBusiness }: SettingsViewProps) {
  const { user, businesses, activeBusiness, selectBusiness, deleteBusiness } = useAuth();
  const { showToast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<Business | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBusiness(deleteTarget.id);
      showToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(formatReadableError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Business Profile &amp; Shops</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each business keeps its own private products, inventory history, and sales records
          </p>
        </div>
        <button
          type="button"
          onClick={onNewBusiness}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Business
        </button>
      </div>

      {/* Active Businesses List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Your Registered Businesses ({businesses.length})
          </h3>
        </div>
        <ul className="divide-y divide-slate-100">
          {businesses.map((biz) => {
            const isActive = biz.id === activeBusiness?.id;
            return (
              <li
                key={biz.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#EFFAF5] text-[#0F624A] flex items-center justify-center shrink-0 mt-0.5">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {biz.name}
                      </span>
                      {isActive && (
                        <span className="text-xs font-medium text-[#0F624A]">· Active</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {biz.category} · NGN (₦)
                      {biz.phone ? ` · ${biz.phone}` : ''}
                    </div>
                    {biz.address && (
                      <div className="text-xs text-slate-500 mt-0.5 truncate">{biz.address}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => selectBusiness(biz.id)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-lg transition-colors whitespace-nowrap"
                    >
                      Switch to shop
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditBusiness(biz)}
                    aria-label={`Edit ${biz.name}`}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {businesses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(biz)}
                      aria-label={`Delete ${biz.name}`}
                      className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Owner Account */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Owner Account</h3>
        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Full Name</dt>
            <dd className="font-medium text-slate-900 mt-0.5">
              {user?.displayName || 'Shop Owner'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Email Address</dt>
            <dd className="font-medium text-slate-900 mt-0.5">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Email Verification</dt>
            <dd className="font-medium text-[#0F624A] mt-0.5">
              {user?.emailVerified ? 'Verified' : 'Pending verification'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Default Currency</dt>
            <dd className="font-medium text-slate-900 mt-0.5">Nigerian Naira (₦ · NGN)</dd>
          </div>
        </dl>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete business profile?"
        description={`Removing "${deleteTarget?.name}" removes this shop from your active workspace switcher. Only proceed if you no longer manage this shop.`}
        confirmLabel="Delete Business"
        destructive
        loading={deleting}
      />
    </div>
  );
}
