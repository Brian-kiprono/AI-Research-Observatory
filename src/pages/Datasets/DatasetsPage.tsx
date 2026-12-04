import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Search } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import type { BenchmarkSpec, DatasetRecord } from '../../types/research.ts';

export default function DatasetsPage() {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [activeTab, setActiveTab] = useState<'datasets' | 'benchmarks'>('datasets');
  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [modality, setModality] = useState('all');

  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkSpec[]>([]);
  const [benchNote, setBenchNote] = useState('');
  const [sourceMode, setSourceMode] = useState<'live' | 'cached-fallback'>('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [dsRes, bmRes] = await Promise.all([
          observatoryApi.getDatasets({ q: appliedQuery, modality, page: 1, pageSize: 20 }, signal),
          observatoryApi.getBenchmarks(signal),
        ]);
        setDatasets(dsRes.items);
        setSourceMode(dsRes.sourceMode);
        setProviders(dsRes.providers);
        setBenchmarks(bmRes.items);
        setBenchNote(bmRes.attributionNote);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load datasets and benchmarks.');
      } finally {
        setLoading(false);
      }
    },
    [appliedQuery, modality],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(queryInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Datasets & Evaluation Benchmarks
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Inspect open training corpora and standardized evaluation benchmarks with documented
            methodologies and limitations.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('datasets')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'datasets'
                ? 'bg-white dark:bg-[#0D111A] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Datasets ({datasets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('benchmarks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'benchmarks'
                ? 'bg-white dark:bg-[#0D111A] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Benchmarks ({benchmarks.length})
          </button>
        </div>
      </div>

      {activeTab === 'datasets' ? (
        <>
          <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Search datasets (e.g. Dolma, FineWeb, GPQA, SWE-bench)..."
                  aria-label="Search datasets"
                  className="w-full h-10 pl-9 pr-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
                />
              </div>
              <button
                type="submit"
                className="h-10 px-4 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                Search
              </button>
            </form>

            <select
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              aria-label="Filter datasets by modality"
              className="h-10 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="all">All Modalities</option>
              <option value="Text">Text</option>
              <option value="Code">Code</option>
              <option value="Image">Image</option>
              <option value="Audio">Audio</option>
            </select>
          </div>

          {providers.length > 0 && (
            <SourceAttributionBanner sourceMode={sourceMode} providers={providers} />
          )}

          {error && <ErrorState message={error} onRetry={() => void loadData()} />}

          {loading ? (
            <LoadingSkeletonList count={4} />
          ) : datasets.length === 0 ? (
            <EmptyState
              title="No matching datasets"
              description="Reset your dataset query or modality filter."
              actionLabel="Reset"
              onAction={() => {
                setQueryInput('');
                setAppliedQuery('');
                setModality('all');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {datasets.map((ds) => {
                const saved = isBookmarked('dataset', ds.id);
                return (
                  <article
                    key={ds.id}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-mono text-slate-500">
                          {ds.creator} · {ds.sourceProvider}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            void toggleBookmark({
                              itemId: ds.id,
                              itemType: 'dataset',
                              title: ds.name,
                              subtitle: ds.creator,
                              sourceProvider: ds.sourceProvider,
                              sourceUrl: ds.repositoryUrl,
                            })
                          }
                          aria-label={saved ? 'Remove dataset bookmark' : 'Bookmark dataset'}
                          className="p-1.5 rounded text-slate-500 hover:text-cyan-500"
                        >
                          {saved ? (
                            <BookmarkCheck className="w-4 h-4 text-cyan-500" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {ds.name}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3">
                        {ds.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 space-y-2 text-xs">
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-slate-500">
                        <span>Size: {ds.sizeLabel ?? 'Not available'}</span>
                        <span>License: {ds.license ?? 'Not available'}</span>
                        {ds.downloads !== null && (
                          <span>Downloads: {ds.downloads.toLocaleString()}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500">
                          {ds.modalities.join(', ')} · {ds.tasks.join(', ')}
                        </span>
                        <div className="flex items-center gap-3">
                          <ExternalLink
                            href={ds.repositoryUrl}
                            className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                          >
                            Repository
                          </ExternalLink>
                          {ds.associatedPaperUrl && (
                            <ExternalLink
                              href={ds.associatedPaperUrl}
                              className="text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              Paper
                            </ExternalLink>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {benchNote && (
            <div className="border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] rounded-lg px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
              {benchNote}
            </div>
          )}

          {benchmarks.map((bm) => (
            <section
              key={bm.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">{bm.domain}</p>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                    {bm.name}
                  </h2>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Evaluated {bm.evaluationDate} ·{' '}
                  <ExternalLink href={bm.sourceUrl} className="text-cyan-600 dark:text-cyan-400 hover:underline">
                    {bm.sourceName}
                  </ExternalLink>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-200 mb-1">
                    Evaluation Methodology
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {bm.methodology}
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-200 mb-1">
                    Known Limitations & Comparability Caveats
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {bm.limitations}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Model</th>
                      <th className="py-2 pr-4 font-medium">Organization</th>
                      <th className="py-2 pr-4 font-medium">Reported Score</th>
                      <th className="py-2 pr-4 font-medium">Evaluation Setting</th>
                      <th className="py-2 font-medium">Attribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                    {bm.reportedScores.map((entry) => (
                      <tr key={entry.modelName}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                          {entry.modelName}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">
                          {entry.organization}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                          {entry.score}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">
                          {entry.setting}
                        </td>
                        <td className="py-2.5">
                          <ExternalLink
                            href={entry.sourceUrl}
                            className="text-cyan-600 dark:text-cyan-400 hover:underline"
                          >
                            Source report
                          </ExternalLink>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
