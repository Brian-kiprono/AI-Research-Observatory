import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeletonList } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { observatoryApi } from '../../services/api/client.ts';
import { useObservatoryStore } from '../../stores/observatoryStore.ts';
import type {
  AIModelRecord,
  DatasetRecord,
  ResearchInstitution,
  ResearchPaper,
  ResearchTopic,
  ScientificDiscovery,
} from '../../types/research.ts';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [queryInput, setQueryInput] = useState(initialQ);
  const [scope, setScope] = useState('all');

  const { searchHistory, addSearchHistory, clearSearchHistory } = useObservatoryStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<{
    papers: ResearchPaper[];
    models: AIModelRecord[];
    datasets: DatasetRecord[];
    institutions: ResearchInstitution[];
    discoveries: ScientificDiscovery[];
    topics: ResearchTopic[];
  } | null>(null);

  const activeQuery = searchParams.get('q') ?? '';

  useEffect(() => {
    if (!activeQuery.trim()) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    addSearchHistory(activeQuery);

    observatoryApi
      .globalSearch(activeQuery, scope, controller.signal)
      .then((res) =>
        setResults({
          papers: res.papers,
          models: res.models,
          datasets: res.datasets,
          institutions: res.institutions,
          discoveries: res.discoveries,
          topics: res.topics,
        }),
      )
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Search request failed.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [activeQuery, scope, addSearchHistory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryInput.trim();
    if (!clean) return;
    setSearchParams({ q: clean });
  };

  const totalMatches = results
    ? results.papers.length +
      results.models.length +
      results.datasets.length +
      results.institutions.length +
      results.discoveries.length +
      results.topics.length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Global Observatory Search
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Search across live research papers, foundation models, datasets, institutions, topics,
          and verified developments.
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search across all research entities (e.g. AlphaFold, Llama, diffusion, MIT)..."
              aria-label="Global observatory search"
              className="w-full h-11 pl-9 pr-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 text-sm font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All Entities' },
            { id: 'papers', label: 'Papers' },
            { id: 'models', label: 'Models' },
            { id: 'datasets', label: 'Datasets' },
            { id: 'institutions', label: 'Institutions' },
            { id: 'discoveries', label: 'Discoveries' },
            { id: 'topics', label: 'Topics' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md ${
                scope === tab.id
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {searchHistory.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              Recent queries:
            </span>
            {searchHistory.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQueryInput(item);
                  setSearchParams({ q: item });
                }}
                className="text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                {item}
              </button>
            ))}
            <button
              type="button"
              onClick={clearSearchHistory}
              className="ml-auto text-slate-500 hover:text-rose-500"
            >
              Clear history
            </button>
          </div>
        )}
      </div>

      {error && <ErrorState message={error} />}

      {loading && <LoadingSkeletonList count={4} />}

      {!loading && activeQuery && results && totalMatches === 0 && (
        <EmptyState
          title={`No matches found for "${activeQuery}"`}
          description="Try a broader scientific term, model family, or institution name."
        />
      )}

      {!loading && results && totalMatches > 0 && (
        <div className="space-y-8">
          {results.papers.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">
                Research Papers ({results.papers.length})
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#0D111A]">
                {results.papers.map((p) => (
                  <div key={p.id} className="p-4 space-y-1">
                    <p className="text-xs font-mono text-slate-500">
                      {p.sourceProvider} · {p.publishedDate}
                    </p>
                    <Link
                      to={`/research/paper?id=${encodeURIComponent(p.id)}`}
                      className="text-sm font-semibold hover:text-cyan-500 block"
                    >
                      {p.title}
                    </Link>
                    <p className="text-xs text-slate-500 truncate">{p.authors.join(', ')}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {results.models.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">AI Models ({results.models.length})</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.models.map((m) => (
                  <Link
                    key={m.id}
                    to={`/models/detail?id=${encodeURIComponent(m.id)}`}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 hover:border-cyan-500/60"
                  >
                    <p className="text-xs font-mono text-slate-500">
                      {m.organization} · {m.openWeight ? 'Open-weight' : 'API'}
                    </p>
                    <h3 className="text-sm font-semibold mt-1">{m.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{m.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.datasets.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Datasets ({results.datasets.length})</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.datasets.map((d) => (
                  <div
                    key={d.id}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-1"
                  >
                    <p className="text-xs font-mono text-slate-500">{d.creator}</p>
                    <h3 className="text-sm font-semibold">{d.name}</h3>
                    <ExternalLink
                      href={d.repositoryUrl}
                      className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline inline-block pt-1"
                    >
                      Open dataset repository
                    </ExternalLink>
                  </div>
                ))}
              </div>
            </section>
          )}

          {results.institutions.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">
                Institutions ({results.institutions.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.institutions.map((i) => (
                  <div
                    key={i.id}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4"
                  >
                    <h3 className="text-sm font-semibold">{i.name}</h3>
                    <p className="text-xs text-slate-500 mt-1">{i.focusAreas.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {results.topics.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Research Topics ({results.topics.length})</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.topics.map((t) => (
                  <Link
                    key={t.id}
                    to={`/topics/${t.slug}`}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 hover:border-cyan-500/60"
                  >
                    <h3 className="text-sm font-semibold">{t.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{t.overview}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
