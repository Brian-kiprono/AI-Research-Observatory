import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import type { ScientificDiscovery } from '../../types/research.ts';

const CATEGORIES = [
  'all',
  'Artificial Intelligence',
  'Medicine and Biology',
  'Chemistry',
  'Climate Science',
  'Physics',
  'Robotics',
];

const CLASSIFICATIONS = [
  'all',
  'Peer-Reviewed Study',
  'Verified Preprint',
  'Institutional Technical Report',
];

export default function DiscoveriesPage() {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [category, setCategory] = useState('all');
  const [classification, setClassification] = useState('all');
  const [items, setItems] = useState<ScientificDiscovery[]>([]);
  const [sourceMode, setSourceMode] = useState<'live' | 'cached-fallback'>('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDiscoveries = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await observatoryApi.getDiscoveries(
          { category, classification, page: 1, pageSize: 18 },
          signal,
        );
        setItems(res.items);
        setSourceMode(res.sourceMode);
        setProviders(res.providers);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load scientific developments.');
      } finally {
        setLoading(false);
      }
    },
    [category, classification],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDiscoveries(controller.signal);
    return () => controller.abort();
  }, [loadDiscoveries]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Scientific Discoveries & Developments
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Editorial research monitor distinguishing peer-reviewed journal findings from preprints
          and institutional technical reports.
        </p>
      </div>

      {/* Category & Classification Filters */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {cat === 'all' ? 'All Disciplines' : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 mr-1">Publication Status:</span>
          {CLASSIFICATIONS.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => setClassification(cls)}
              className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                classification === cls
                  ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              {cls === 'all' ? 'All Classifications' : cls}
            </button>
          ))}
        </div>
      </div>

      {providers.length > 0 && (
        <SourceAttributionBanner sourceMode={sourceMode} providers={providers} />
      )}

      {error && <ErrorState message={error} onRetry={() => void loadDiscoveries()} />}

      {loading ? (
        <LoadingSkeletonList count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching developments"
          description="Try selecting a different scientific discipline or publication classification."
          actionLabel="Show all"
          onAction={() => {
            setCategory('all');
            setClassification('all');
          }}
        />
      ) : (
        <div className="space-y-4">
          {items.map((disc) => {
            const saved = isBookmarked('discovery', disc.id);
            return (
              <article
                key={disc.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 sm:p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {disc.editorialClassification} · {disc.category} · {disc.publishedDate} ·{' '}
                    {disc.sourceName}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void toggleBookmark({
                        itemId: disc.id,
                        itemType: 'discovery',
                        title: disc.headline,
                        subtitle: `${disc.institution} · ${disc.publishedDate}`,
                        sourceProvider: disc.sourceName,
                        sourceUrl: disc.originalUrl,
                      })
                    }
                    aria-label={saved ? 'Remove saved discovery' : 'Save discovery'}
                    className="p-1.5 rounded text-slate-500 hover:text-cyan-500"
                  >
                    {saved ? (
                      <BookmarkCheck className="w-4 h-4 text-cyan-500" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  {disc.headline}
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {disc.summary}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/70 text-xs">
                  <span className="text-slate-500">
                    {disc.institution}
                    {disc.researchers.length > 0
                      ? ` · ${disc.researchers.slice(0, 3).join(', ')}`
                      : ''}
                  </span>
                  <div className="flex items-center gap-4">
                    {disc.supportingPaperId && (
                      <Link
                        to={`/research/paper?id=${encodeURIComponent(disc.supportingPaperId)}`}
                        className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Supporting paper
                      </Link>
                    )}
                    <ExternalLink
                      href={disc.originalUrl}
                      className="text-slate-600 dark:text-slate-300 hover:underline"
                    >
                      Original source
                    </ExternalLink>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
