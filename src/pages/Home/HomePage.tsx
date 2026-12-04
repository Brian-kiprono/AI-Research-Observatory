import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, BookmarkCheck, Compass, Cpu, FileText, FolderKanban, Search } from 'lucide-react';
import { TopicVolumeChart } from '../../components/data-display/ScientificCharts.tsx';
import {
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import type {
  AIModelRecord,
  ResearchInstitution,
  ResearchPaper,
  ResearchTopic,
  ScientificDiscovery,
} from '../../types/research.ts';

const PRIMARY_DESTINATIONS = [
  {
    title: 'Research Intelligence',
    description: 'Search and analyze peer-reviewed studies and preprints across arXiv, OpenAlex, and Crossref.',
    to: '/research',
    icon: FileText,
    cta: 'Browse papers',
  },
  {
    title: 'Model Observatory',
    description: 'Inspect and compare foundation models, licenses, modalities, and official documentation.',
    to: '/models',
    icon: Cpu,
    cta: 'Explore models',
  },
  {
    title: 'Discovery Monitor',
    description: 'Follow verified scientific developments with clear editorial and peer-review classification.',
    to: '/discoveries',
    icon: Compass,
    cta: 'View developments',
  },
  {
    title: 'Research Workspace',
    description: 'Organize research questions, annotate findings, and sync collections to your personal library.',
    to: '/workspace',
    icon: FolderKanban,
    cta: 'Open workspace',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [searchInput, setSearchInput] = useState('');
  const [papers, setPapers] = useState<ResearchPaper[]>([]);
  const [models, setModels] = useState<AIModelRecord[]>([]);
  const [discoveries, setDiscoveries] = useState<ScientificDiscovery[]>([]);
  const [institutions, setInstitutions] = useState<ResearchInstitution[]>([]);
  const [topics, setTopics] = useState<ResearchTopic[]>([]);
  const [recommendedPapers, setRecommendedPapers] = useState<ResearchPaper[]>([]);
  const [sourceMode, setSourceMode] = useState<'live' | 'cached-fallback'>('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [papersRes, modelsRes, discRes, instRes, topicsRes] = await Promise.all([
        observatoryApi.getPapers({ sort: 'newest', page: 1, pageSize: 4 }, signal),
        observatoryApi.getModels({ page: 1, pageSize: 4 }, signal),
        observatoryApi.getDiscoveries({ page: 1, pageSize: 3 }, signal),
        observatoryApi.getInstitutions(signal),
        observatoryApi.getTopics(signal),
      ]);
      setPapers(papersRes.items);
      setSourceMode(papersRes.sourceMode);
      setProviders(papersRes.providers);
      setModels(modelsRes.items);
      setDiscoveries(discRes.items);
      setInstitutions(instRes.items.slice(0, 4));
      setTopics(topicsRes.items);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Unable to load observatory overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user || !profile?.researchInterests?.length) {
      setRecommendedPapers([]);
      return;
    }
    const controller = new AbortController();
    const query = profile.researchInterests[0];
    observatoryApi
      .getPapers({ q: query, sort: 'citations', page: 1, pageSize: 3 }, controller.signal)
      .then((res) => setRecommendedPapers(res.items))
      .catch(() => undefined);
    return () => controller.abort();
  }, [user, profile]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="space-y-10">
      {/* Hero & Search Anchor */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 pb-8">
        <div className="max-w-3xl">
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400 mb-2">
            Scientific Intelligence Platform
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
            Explore research, models, and scientific developments.
          </h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            A verifiable digital observatory indexing scientific publications, foundation models,
            evaluation benchmarks, and research institutions directly from primary scholarly APIs.
          </p>
        </div>

        <form onSubmit={handleGlobalSearch} className="mt-6 max-w-2xl flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search papers, models, DOIs, arXiv IDs, datasets, or institutions..."
              aria-label="Global research search"
              className="w-full h-11 pl-10 pr-4 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 text-sm font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            Search Observatory
          </button>
        </form>
      </section>

      {/* Four Primary Product Destinations */}
      <section aria-labelledby="destinations-heading">
        <h2 id="destinations-heading" className="sr-only">
          Primary Observatory Destinations
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRIMARY_DESTINATIONS.map((dest) => {
            const Icon = dest.icon;
            return (
              <Link
                key={dest.to}
                to={dest.to}
                className="group border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 hover:border-cyan-500/70 transition-colors flex flex-col justify-between"
              >
                <div>
                  <Icon
                    className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-3"
                    aria-hidden="true"
                  />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {dest.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {dest.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 group-hover:translate-x-0.5 transition-transform">
                  {dest.cta}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {providers.length > 0 && (
        <SourceAttributionBanner sourceMode={sourceMode} providers={providers} />
      )}

      {error && <ErrorState message={error} onRetry={() => void loadOverview()} />}

      {/* Personalized Recommendations when authenticated */}
      {user && recommendedPapers.length > 0 && (
        <section aria-labelledby="recommended-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2
                id="recommended-heading"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Recommended for Your Research Interests
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Matched to your selected interest: {profile?.researchInterests?.[0]}
              </p>
            </div>
            <Link
              to="/settings"
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              Edit interests
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendedPapers.map((paper) => (
              <Link
                key={paper.id}
                to={`/research/paper?id=${encodeURIComponent(paper.id)}`}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 hover:border-cyan-500/60 transition-colors"
              >
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {paper.sourceProvider} · {paper.publishedDate}
                </p>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                  {paper.title}
                </h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {paper.authors.slice(0, 3).join(', ')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Papers + Topic Volume Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Recent Research Publications
            </h2>
            <Link
              to="/research"
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              View all papers
            </Link>
          </div>

          {loading ? (
            <LoadingSkeletonList count={3} />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#0D111A]">
              {papers.map((paper) => {
                const saved = isBookmarked('paper', paper.id);
                return (
                  <article key={paper.id} className="p-4 sm:p-5 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                        {paper.isPeerReviewed ? 'Peer-Reviewed' : 'Preprint (Not peer-reviewed)'}
                        {' · '}
                        {paper.publishedDate}
                        {' · '}
                        {paper.sourceProvider}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleBookmark({
                            itemId: paper.id,
                            itemType: 'paper',
                            title: paper.title,
                            subtitle: paper.authors.slice(0, 3).join(', '),
                            sourceProvider: paper.sourceProvider,
                            sourceUrl: paper.officialUrl,
                          })
                        }
                        aria-label={saved ? 'Remove bookmark' : 'Bookmark paper'}
                        className="p-1.5 rounded text-slate-500 hover:text-cyan-500 transition-colors shrink-0"
                      >
                        {saved ? (
                          <BookmarkCheck className="w-4 h-4 text-cyan-500" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      <Link
                        to={`/research/paper?id=${encodeURIComponent(paper.id)}`}
                        className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                      >
                        {paper.title}
                      </Link>
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {paper.authors.slice(0, 5).join(', ') || 'Authors not listed'}
                    </p>
                    <div className="flex items-center gap-4 pt-1 text-xs">
                      <span className="font-mono text-slate-500">
                        Citations:{' '}
                        {paper.citationCount !== null
                          ? paper.citationCount.toLocaleString()
                          : 'Not available'}
                      </span>
                      <ExternalLink
                        href={paper.officialUrl}
                        className="text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Source record
                      </ExternalLink>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <TopicVolumeChart topics={topics} />

          {/* Featured Institutions */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-white dark:bg-[#0D111A] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Research Institutions
              </h2>
              <Link
                to="/institutions"
                className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Explore all
              </Link>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {institutions.map((inst) => (
                <div key={inst.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {inst.name}
                    </span>
                    <span className="text-xs font-mono text-slate-500 shrink-0">
                      {inst.worksCount !== null
                        ? `${inst.worksCount.toLocaleString()} works`
                        : inst.country}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {inst.focusAreas.slice(0, 3).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Models & Scientific Developments */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              AI Models Snapshot
            </h2>
            <Link
              to="/models"
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              Compare models
            </Link>
          </div>
          <div className="space-y-3">
            {models.map((model) => (
              <Link
                key={model.id}
                to={`/models/detail?id=${encodeURIComponent(model.id)}`}
                className="block border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 hover:border-cyan-500/60 transition-colors"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {model.name}
                  </h3>
                  <span className="text-xs font-mono text-slate-500">
                    {model.openWeight ? 'Open weights' : 'API / Proprietary'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {model.organization} · {model.modalities.join(', ')} · Context:{' '}
                  {model.contextWindow ?? 'Not available'}
                </p>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Verified Scientific Developments
            </h2>
            <Link
              to="/discoveries"
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              All developments
            </Link>
          </div>
          <div className="space-y-3">
            {discoveries.map((disc) => (
              <div
                key={disc.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-1.5"
              >
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {disc.editorialClassification} · {disc.category} · {disc.publishedDate}
                </p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {disc.headline}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {disc.summary}
                </p>
                <div className="pt-1 flex items-center gap-4 text-xs">
                  <span className="text-slate-500">{disc.institution}</span>
                  <ExternalLink
                    href={disc.originalUrl}
                    className="text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    Original study
                  </ExternalLink>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Data Provenance Explanation */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] rounded-lg p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Data Provenance & Verification Standards
        </h2>
        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-4xl">
          Publications are queried live from arXiv, OpenAlex, and Crossref. Open-weight models and
          datasets are indexed from Hugging Face Hub alongside official laboratory technical reports.
          Preprints are explicitly distinguished from peer-reviewed journal and conference articles,
          and undisclosed model parameters or context windows are labeled “Not available” rather than
          estimated.
        </p>
      </section>
    </div>
  );
}
