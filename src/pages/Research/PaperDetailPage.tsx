import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookmarkCheck, Bot, FileText, FolderPlus } from 'lucide-react';
import { ErrorState, LoadingSkeletonList } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import { updateResearchProject } from '../../services/firebase/workspaceService.ts';
import type { PaperSummaryResult, ResearchPaper } from '../../types/research.ts';

export default function PaperDetailPage() {
  const [searchParams] = useSearchParams();
  const paperId = searchParams.get('id') ?? '';
  const { user, projects } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [paper, setPaper] = useState<ResearchPaper | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<PaperSummaryResult | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [attachStatus, setAttachStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!paperId) {
      setError('No publication identifier provided.');
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    observatoryApi
      .getPaperDetail(paperId, controller.signal)
      .then((res) => setPaper(res.paper))
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load paper details.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [paperId]);

  const handleGenerateSummary = async () => {
    if (!paper?.abstract) return;
    setSummarizing(true);
    setSummaryError(null);
    try {
      const res = await observatoryApi.summarizePaper({
        title: paper.title,
        abstract: paper.abstract,
        authors: paper.authors,
        officialUrl: paper.officialUrl,
        publishedDate: paper.publishedDate,
        venue: paper.venue,
      });
      setSummary(res.summary);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to summarize paper.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleAttachToProject = async () => {
    if (!user || !user.emailVerified || !selectedProjectId || !paper) return;
    const target = projects.find((p) => p.id === selectedProjectId);
    if (!target) return;
    const nextPapers = Array.from(new Set([...target.attachedPaperIds, paper.id])).slice(0, 30);
    try {
      await updateResearchProject(user.uid, target.id, { attachedPaperIds: nextPapers });
      setAttachStatus(`Attached to "${target.title}".`);
    } catch (err) {
      setAttachStatus(err instanceof Error ? err.message : 'Failed to attach paper.');
    }
  };

  if (loading) return <LoadingSkeletonList count={2} />;
  if (error || !paper) {
    return (
      <div className="space-y-4">
        <Link
          to="/research"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Research Papers
        </Link>
        <ErrorState message={error || 'Publication not found.'} />
      </div>
    );
  }

  const saved = isBookmarked('paper', paper.id);

  return (
    <div className="space-y-8 max-w-4xl">
      <Link
        to="/research"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Research Papers
      </Link>

      <article className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {paper.isPeerReviewed
              ? `Peer-reviewed · ${paper.venue || paper.publicationType}`
              : `Preprint (Not peer-reviewed) · ${paper.venue || 'arXiv'}`}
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
              saved
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500'
            }`}
          >
            {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            {saved ? 'Saved in Library' : 'Save to Library'}
          </button>
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
          {paper.title}
        </h1>

        <div className="text-sm text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100">Authors: </span>
          {paper.authors.join(', ') || 'Not listed'}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-xs">
          <div>
            <dt className="text-slate-500">Published Date</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {paper.publishedDate}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Updated Date</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {paper.updatedDate || 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Citation Count</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {paper.citationCount !== null
                ? paper.citationCount.toLocaleString()
                : 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Identifiers</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 truncate">
              {paper.doi ? `DOI: ${paper.doi}` : paper.arxivId ? `arXiv: ${paper.arxivId}` : paper.id}
            </dd>
          </div>
        </dl>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Abstract</h2>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {paper.abstract || 'Abstract text is not provided by this metadata source.'}
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <ExternalLink
            href={paper.officialUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Open Official Publication
          </ExternalLink>
          {paper.pdfUrl && (
            <ExternalLink
              href={paper.pdfUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              View Authorized PDF
            </ExternalLink>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">{paper.attributionNote}</p>
      </article>

      {/* Attach to Workspace Project */}
      {user && user.emailVerified && projects.length > 0 && (
        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-cyan-500" />
            Attach to Research Workspace Project
          </h2>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              aria-label="Select workspace project"
              className="flex-1 h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            >
              <option value="">Choose a workspace project...</option>
              {projects
                .filter((p) => p.status !== 'archived')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={!selectedProjectId}
              onClick={() => void handleAttachToProject()}
              className="h-9 px-4 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500 disabled:opacity-40"
            >
              Attach Paper
            </button>
          </div>
          {attachStatus && <p className="text-xs text-cyan-600 dark:text-cyan-400">{attachStatus}</p>}
        </section>
      )}

      {/* Optional AI Structured Paper Analysis */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bot className="w-4 h-4 text-cyan-500" />
              Structured Paper Synthesis (Optional AI)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distinguishes abstract-stated facts from AI-generated methodological synthesis.
            </p>
          </div>
          <button
            type="button"
            disabled={!paper.abstract || summarizing}
            onClick={() => void handleGenerateSummary()}
            className="px-4 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {summarizing ? 'Analyzing abstract...' : 'Analyze Abstract'}
          </button>
        </div>

        {summaryError && (
          <div className="rounded-md border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200">
            {summaryError}
          </div>
        )}

        {summary && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Short Summary
              </h3>
              <p className="mt-1 text-slate-800 dark:text-slate-200">{summary.shortSummary}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Detailed Synthesis
              </h3>
              <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                {summary.detailedSummary}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Key Contributions
                </h3>
                <ul className="mt-1.5 list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  {summary.keyContributions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Main Findings
                </h3>
                <ul className="mt-1.5 list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  {summary.mainFindings.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Methodology
              </h3>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{summary.methodology}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Limitations
                </h3>
                <ul className="mt-1.5 list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  {summary.limitations.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Future Directions
                </h3>
                <ul className="mt-1.5 list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  {summary.futureDirections.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              Epistemic boundary: {summary.explicitlyStatedVsInterpretationNote}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
