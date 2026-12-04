import { AlertCircle, Database, RefreshCw } from 'lucide-react';

export function LoadingSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading research records">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D111A] rounded-lg p-5 animate-pulse"
        >
          <div className="h-3 w-44 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
          <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
          <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/60 rounded mb-2" />
          <div className="h-3.5 w-5/6 bg-slate-100 dark:bg-slate-800/60 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-8 text-center">
      <Database className="w-6 h-6 mx-auto mb-3 text-slate-400" aria-hidden="true" />
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-4">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/20 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-rose-900 dark:text-rose-200">
            Data retrieval error
          </p>
          <p className="text-sm text-rose-700 dark:text-rose-300/90 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function SourceAttributionBanner({
  sourceMode,
  providers,
  notice,
}: {
  sourceMode: 'live' | 'cached-fallback' | string;
  providers: string[];
  notice?: string;
}) {
  const isFallback = sourceMode === 'cached-fallback';
  return (
    <div
      className={`rounded-lg border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
        isFallback
          ? 'border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200'
          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] text-slate-600 dark:text-slate-400'
      }`}
    >
      <span>
        {isFallback ? 'Snapshot Mode' : 'Live Provider Feed'} · Sources: {providers.join(', ')}
      </span>
      {notice && <span className="text-amber-800 dark:text-amber-300">{notice}</span>}
    </div>
  );
}
