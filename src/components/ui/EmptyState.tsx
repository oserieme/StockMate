import React from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  showIllustration?: boolean;
}

const EMPTY_ILLUSTRATION = '/src/assets/images/stockmate_empty_shelf_1797768323593.jpg';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  showIllustration = false,
}: EmptyStateProps) {
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
      {showIllustration && !imgFailed && (
        <div className="w-28 h-28 rounded-xl overflow-hidden mb-5 border border-slate-200 bg-slate-50">
          <img
            src={EMPTY_ILLUSTRATION}
            alt="Empty shelf boxes ready to be stocked"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-500 max-w-sm leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
