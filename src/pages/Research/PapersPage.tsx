import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Search, Share2 } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import type { ResearchPaper } from '../../types/research.ts';

const CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'cs.AI', label: 'Artificial Intelligence (cs.AI)' },
  { value: 'cs.LG', label: 'Machine Learning (cs.LG)' },
  { value: 'cs.CL', label: 'Computation & Language (cs.CL)' },
  { value: 'cs.CV', label: 'Computer Vision (cs.CV)' },
  { value: 'cs.RO', label: 'Robotics (cs.RO)' },
  { value: 'q-bio', label: 'Quantitative Biology (q-bio)' },
];

const TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'preprint', label: 'Preprint' },
  { value: 'journal-article', label: 'Journal Article' },
  { value: 'conference-paper', label: 'Conference Paper' },
  { value: 'technical-report', label: 'Technical Report' },
];

export default function PapersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [queryInput, setQueryInput] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [pubType, setPubType] = useState(searchParams.get('type') ?? 'all');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'newest');
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') ?? '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  const [papers, setPapers] = useState<ResearchPaper[]>([]);
  const [totalEstimated, setTotalEstimated] = useState(0);
  const [sourceMode, setSourceMode] = useState<'live' | 'cached-fallback'>('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeQuery = searchParams.get('q') ?? '';

  const fetchPapers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await observatoryApi.getPapers(
          {
            q: activeQuery,
            category,
            type: pubType,
            sort,
            dateFrom,
            page,
            pageSize: 10,
          },
          signal,
        );
        setPapers(res.items);
        setTotalEstimated(res.totalEstimated);
        setSourceMode(res.sourceMode);
        setProviders(res.providers);
        setNotice(res.notice);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load publications.');
      } finally {
        setLoading(false);
      }
    },
    [activeQuery, category, pubType, sort, dateFrom, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchPapers(controller.signal);
    return () => controller.abort();
  }, [fetchPapers]);

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (queryInput.trim()) next.set('q', queryInput.trim());
    else next.delete('q');
    next.set('page', '1');
    setSearchParams(next);
  };

  const handleShare = async (paper: ResearchPaper) => {
    const shareUrl = `${window.location.origin}/research/paper?id=${encodeURIComponent(paper.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(paper.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback: ignore if clipboard is blocked
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Research Publications
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Search peer-reviewed literature and preprints by title, author, institution, or topic.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-4">
        <form onSubmit={applySearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search title, author, institution, or keyword (e.g. AlphaFold, attention, RLHF)..."
              aria-label="Search research papers"
              className="w-full h-10 pl-9 pr-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 text-sm font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            Search Papers
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="paper-category" className="block text-xs text-slate-500 mb-1">
              Category
            </label>
            <select
              id="paper-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="paper-type" className="block text-xs text-slate-500 mb-1">
              Publication Type
            </label>
            <select
              id="paper-type"
              value={pubType}
              onChange={(e) => {
                setPubType(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100"
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="paper-date" className="block text-xs text-slate-500 mb-1">
              Published After
            </label>
            <input
              id="paper-date"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="paper-sort" className="block text-xs text-slate-500 mb-1">
              Sort Order
            </label>
            <select
              id="paper-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100"
            >
              <option value="newest">Newest Published</option>
              <option value="relevance">Relevance</option>
              <option value="citations">Citation Count (OpenAlex)</option>
            </select>
          </div>
        </div>
      </div>

      {providers.length > 0 && (
        <SourceAttributionBanner sourceMode={sourceMode} providers={providers} notice={notice} />
      )}

      {error && <ErrorState message={error} onRetry={() => void fetchPapers()} />}

      {loading ? (
        <LoadingSkeletonList count={5} />
      ) : papers.length === 0 ? (
        <EmptyState
          title="No matching publications found"
          description="Try broadening your search terms or clearing the publication date and category filters."
          actionLabel="Reset filters"
          onAction={() => {
            setQueryInput('');
            setCategory('all');
            setPubType('all');
            setDateFrom('');
            setSort('newest');
            setPage(1);
            setSearchParams({});
          }}
        />
      ) : (
        <div className="space-y-4">
          {papers.map((paper) => {
            const saved = isBookmarked('paper', paper.id);
            return (
              <article
                key={paper.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {paper.isPeerReviewed
                      ? `Peer-reviewed · ${paper.venue || paper.publicationType}`
                      : `Preprint (Not peer-reviewed) · ${paper.venue || 'arXiv'}`}
                    {' · '}
                    Published {paper.publishedDate}
                    {paper.arxivId ? ` · arXiv:${paper.arxivId}` : ''}
                    {paper.doi ? ` · DOI:${paper.doi}` : ''}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleShare(paper)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {copiedId === paper.id ? 'Copied' : 'Share'}
                    </button>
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
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border transition-colors ${
                        saved
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                      }`}
                    >
                      {saved ? (
                        <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  <Link
                    to={`/research/paper?id=${encodeURIComponent(paper.id)}`}
                    className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                  >
                    {paper.title}
                  </Link>
                </h2>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {paper.authors.length > 0 ? paper.authors.slice(0, 8).join(', ') : 'Authors not listed'}
                  {paper.authors.length > 8 ? ` +${paper.authors.length - 8} more` : ''}
                  {paper.institutions.length > 0 ? ` · ${paper.institutions.slice(0, 2).join(', ')}` : ''}
                </p>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {paper.abstract || 'Abstract not provided by upstream metadata source.'}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/70 text-xs">
                  <span className="font-mono text-slate-500">
                    Categories: {paper.categories.join(', ') || 'General'} · Citations:{' '}
                    {paper.citationCount !== null
                      ? paper.citationCount.toLocaleString()
                      : 'Not available'}
                  </span>
                  <div className="flex items-center gap-4">
                    <Link
                      to={`/research/paper?id=${encodeURIComponent(paper.id)}`}
                      className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                    >
                      Inspect paper
                    </Link>
                    <ExternalLink
                      href={paper.officialUrl}
                      className="text-slate-600 dark:text-slate-300 hover:underline"
                    >
                      Official record
                    </ExternalLink>
                    {paper.pdfUrl && (
                      <ExternalLink
                        href={paper.pdfUrl}
                        className="text-slate-600 dark:text-slate-300 hover:underline"
                      >
                        PDF
                      </ExternalLink>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-mono text-slate-500">
              Page {page} · ~{totalEstimated.toLocaleString()} indexed matches
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={papers.length < 5}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
