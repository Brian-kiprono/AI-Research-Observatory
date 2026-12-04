import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, GitCompare, Search, X } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import { useObservatoryStore } from '../../stores/observatoryStore.ts';
import type { AIModelRecord } from '../../types/research.ts';

export default function ModelsPage() {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { compareModels, toggleCompareModel, clearCompareModels } = useObservatoryStore();

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [organization, setOrganization] = useState('all');
  const [modality, setModality] = useState('all');
  const [openWeight, setOpenWeight] = useState<'all' | 'open' | 'proprietary'>('all');
  const [license, setLicense] = useState('all');
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);

  const [models, setModels] = useState<AIModelRecord[]>([]);
  const [sourceMode, setSourceMode] = useState<'live' | 'cached-fallback'>('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchModels = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await observatoryApi.getModels(
          {
            q: appliedQuery,
            organization,
            modality,
            openWeight,
            license,
            page: 1,
            pageSize: 24,
          },
          signal,
        );
        setModels(res.items);
        setSourceMode(res.sourceMode);
        setProviders(res.providers);
        setNotice(res.notice);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load AI models.');
      } finally {
        setLoading(false);
      }
    },
    [appliedQuery, organization, modality, openWeight, license],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchModels(controller.signal);
    return () => controller.abort();
  }, [fetchModels]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(queryInput.trim());
  };

  const uniqueOrgs = Array.from(new Set(models.map((m) => m.organization))).slice(0, 12);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Models Observatory
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Explore foundation and open-weight models from Hugging Face Hub and official laboratory
            documentation. Undisclosed metrics are shown as “Not available”.
          </p>
        </div>

        {compareModels.length > 0 && (
          <button
            type="button"
            onClick={() => setShowCompareDrawer((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            <GitCompare className="w-4 h-4" />
            Compare Selected ({compareModels.length}/4)
          </button>
        )}
      </div>

      {/* Side-by-Side Model Comparison Matrix */}
      {showCompareDrawer && compareModels.length > 0 && (
        <section
          aria-label="Model comparison matrix"
          className="border border-cyan-500/50 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Side-by-Side Model Comparison
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={clearCompareModels}
                className="text-xs text-slate-500 hover:text-rose-500"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setShowCompareDrawer(false)}
                className="p-1 text-slate-500 hover:text-slate-200"
                aria-label="Close comparison table"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 pr-4 font-medium text-slate-500 w-36">Attribute</th>
                  {compareModels.map((m) => (
                    <th key={m.id} className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 min-w-[180px]">
                      <div className="flex items-center justify-between gap-2">
                        <span>{m.name}</span>
                        <button
                          type="button"
                          onClick={() => toggleCompareModel(m)}
                          aria-label={`Remove ${m.name} from comparison`}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Organization</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">{m.organization}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Release Date</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3 font-mono">{m.releaseDate || 'Not available'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Family / Arch</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">{m.family}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Modalities</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">{m.modalities.join(', ')}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Context Window</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3 font-mono">{m.contextWindow || 'Not available'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Parameters</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3 font-mono">{m.parameterCount || 'Not available'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Weight Availability</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">{m.openWeight ? 'Open-weight' : 'Proprietary API'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">License</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3 font-mono">{m.license || 'Not available'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Capabilities</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">{m.capabilities.join(', ') || 'Not available'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Documentation</td>
                  {compareModels.map((m) => (
                    <td key={m.id} className="py-2.5 px-3">
                      <ExternalLink
                        href={m.documentationUrl}
                        className="text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Official docs
                      </ExternalLink>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search models by name, organization, or architecture (e.g. Llama, Qwen, Gemini, DeepSeek)..."
              aria-label="Search AI models"
              className="w-full h-10 pl-9 pr-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 text-sm font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            Search Models
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="model-org" className="block text-xs text-slate-500 mb-1">
              Organization
            </label>
            <select
              id="model-org"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="all">All Organizations</option>
              {uniqueOrgs.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="model-modality" className="block text-xs text-slate-500 mb-1">
              Modality
            </label>
            <select
              id="model-modality"
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="all">All Modalities</option>
              <option value="Text">Text</option>
              <option value="Code">Code</option>
              <option value="Image">Image</option>
              <option value="Audio">Audio</option>
              <option value="Video">Video</option>
            </select>
          </div>

          <div>
            <label htmlFor="model-weights" className="block text-xs text-slate-500 mb-1">
              Availability
            </label>
            <select
              id="model-weights"
              value={openWeight}
              onChange={(e) => setOpenWeight(e.target.value as 'all' | 'open' | 'proprietary')}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="all">All Models</option>
              <option value="open">Open-Weight Repositories</option>
              <option value="proprietary">Proprietary / API</option>
            </select>
          </div>

          <div>
            <label htmlFor="model-license" className="block text-xs text-slate-500 mb-1">
              License Filter
            </label>
            <select
              id="model-license"
              value={license}
              onChange={(e) => setLicense(e.target.value)}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="all">All Licenses</option>
              <option value="MIT">MIT</option>
              <option value="APACHE">Apache 2.0</option>
              <option value="Llama">Llama License</option>
              <option value="Proprietary">Proprietary</option>
            </select>
          </div>
        </div>
      </div>

      {providers.length > 0 && (
        <SourceAttributionBanner sourceMode={sourceMode} providers={providers} notice={notice} />
      )}

      {error && <ErrorState message={error} onRetry={() => void fetchModels()} />}

      {loading ? (
        <LoadingSkeletonList count={4} />
      ) : models.length === 0 ? (
        <EmptyState
          title="No matching models"
          description="Clear one or more filters to view verified AI models."
          actionLabel="Reset filters"
          onAction={() => {
            setQueryInput('');
            setAppliedQuery('');
            setOrganization('all');
            setModality('all');
            setOpenWeight('all');
            setLicense('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {models.map((model) => {
            const saved = isBookmarked('model', model.id);
            const compared = compareModels.some((m) => m.id === model.id);
            return (
              <article
                key={model.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {model.organization} · {model.openWeight ? 'Open-weight' : 'Proprietary API'}
                      {model.releaseDate ? ` · ${model.releaseDate}` : ''}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          toggleCompareModel(model);
                          setShowCompareDrawer(true);
                        }}
                        className={`px-2 py-1 text-xs rounded border transition-colors ${
                          compared
                            ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                        }`}
                      >
                        {compared ? 'Comparing' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleBookmark({
                            itemId: model.id,
                            itemType: 'model',
                            title: model.name,
                            subtitle: `${model.organization} · ${model.modalities.join(', ')}`,
                            sourceProvider: model.sourceProvider,
                            sourceUrl: model.documentationUrl,
                          })
                        }
                        aria-label={saved ? 'Remove model bookmark' : 'Bookmark model'}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-cyan-500"
                      >
                        {saved ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-cyan-500" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    <Link
                      to={`/models/detail?id=${encodeURIComponent(model.id)}`}
                      className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                    >
                      {model.name}
                    </Link>
                  </h2>

                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                    {model.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-slate-500 dark:text-slate-400">
                    <span>Context: {model.contextWindow ?? 'Not available'}</span>
                    <span>License: {model.license ?? 'Not available'}</span>
                    {model.downloads !== null && (
                      <span>Downloads: {model.downloads.toLocaleString()}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">{model.modalities.join(' · ')}</span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/models/detail?id=${encodeURIComponent(model.id)}`}
                        className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Details
                      </Link>
                      <ExternalLink
                        href={model.documentationUrl}
                        className="text-slate-600 dark:text-slate-300 hover:underline"
                      >
                        Docs
                      </ExternalLink>
                    </div>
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
