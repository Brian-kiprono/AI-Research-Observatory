import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookmarkCheck, FolderPlus } from 'lucide-react';
import { ErrorState, LoadingSkeletonList } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { observatoryApi } from '../../services/api/client.ts';
import { updateResearchProject } from '../../services/firebase/workspaceService.ts';
import type { AIModelRecord } from '../../types/research.ts';

export default function ModelDetailPage() {
  const [searchParams] = useSearchParams();
  const modelId = searchParams.get('id') ?? '';
  const { user, projects } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [model, setModel] = useState<AIModelRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [attachStatus, setAttachStatus] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    observatoryApi
      .getModels({ page: 1, pageSize: 30 }, controller.signal)
      .then((res) => {
        const match = res.items.find((m) => m.id === modelId) ?? null;
        if (!match) setError('Model record not found.');
        else setModel(match);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load model details.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [modelId]);

  const handleAttach = async () => {
    if (!user || !user.emailVerified || !selectedProjectId || !model) return;
    const target = projects.find((p) => p.id === selectedProjectId);
    if (!target) return;
    const nextModels = Array.from(new Set([...target.attachedModelIds, model.id])).slice(0, 20);
    await updateResearchProject(user.uid, target.id, { attachedModelIds: nextModels });
    setAttachStatus(`Attached ${model.name} to "${target.title}".`);
  };

  if (loading) return <LoadingSkeletonList count={2} />;
  if (error || !model) {
    return (
      <div className="space-y-4">
        <Link
          to="/models"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to AI Models
        </Link>
        <ErrorState message={error || 'Model not found.'} />
      </div>
    );
  }

  const saved = isBookmarked('model', model.id);

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        to="/models"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to AI Models
      </Link>

      <article className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-mono text-slate-500">
            {model.organization} · {model.sourceProvider} ·{' '}
            {model.openWeight ? 'Open-weight' : 'Proprietary API'}
          </p>
          <button
            type="button"
            onClick={() =>
              void toggleBookmark({
                itemId: model.id,
                itemType: 'model',
                title: model.name,
                subtitle: model.organization,
                sourceProvider: model.sourceProvider,
                sourceUrl: model.documentationUrl,
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border ${
              saved
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            {saved ? 'Bookmarked' : 'Bookmark Model'}
          </button>
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
          {model.name}
        </h1>
        <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          {model.description}
        </p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-xs">
          <div>
            <dt className="text-slate-500">Architecture / Family</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">{model.family}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Release Date</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {model.releaseDate || 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Context Window</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {model.contextWindow || 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Parameter Count</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {model.parameterCount || 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">License</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {model.license || 'Not available'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Modalities</dt>
            <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
              {model.modalities.join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Tasks</dt>
            <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
              {model.tasks.join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Hugging Face Downloads</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {model.downloads !== null ? model.downloads.toLocaleString() : 'Not available'}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Documented Capabilities
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {model.capabilities.length > 0 ? model.capabilities.join(' · ') : 'Not available'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <ExternalLink
            href={model.documentationUrl}
            className="px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors"
          >
            Official Documentation
          </ExternalLink>
          {model.repositoryUrl && (
            <ExternalLink
              href={model.repositoryUrl}
              className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Model Repository
            </ExternalLink>
          )}
          {model.paperUrl && (
            <ExternalLink
              href={model.paperUrl}
              className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Technical Report / Paper
            </ExternalLink>
          )}
        </div>
      </article>

      {user && user.emailVerified && projects.length > 0 && (
        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-cyan-500" />
            Attach to Research Workspace Project
          </h2>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              aria-label="Select project"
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
              onClick={() => void handleAttach()}
              className="h-9 px-4 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500 disabled:opacity-40"
            >
              Attach Model
            </button>
          </div>
          {attachStatus && <p className="text-xs text-cyan-600 dark:text-cyan-400">{attachStatus}</p>}
        </section>
      )}
    </div>
  );
}
