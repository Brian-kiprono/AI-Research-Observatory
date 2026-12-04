import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TopicVolumeChart } from '../../components/data-display/ScientificCharts.tsx';
import { ErrorState, LoadingSkeletonList } from '../../components/feedback/States.tsx';
import { observatoryApi } from '../../services/api/client.ts';
import type { ResearchTopic } from '../../types/research.ts';

export default function TopicsPage() {
  const [topics, setTopics] = useState<ResearchTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    observatoryApi
      .getTopics(controller.signal)
      .then((res) => setTopics(res.items))
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load research topics.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Research Topics & Domains
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Structured scientific domains connecting key terminology, publications, models, and
          active research laboratories.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      {loading ? (
        <LoadingSkeletonList count={4} />
      ) : (
        <>
          <TopicVolumeChart topics={topics} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topics.map((topic) => (
              <Link
                key={topic.id}
                to={`/topics/${topic.slug}`}
                className="group border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 hover:border-cyan-500/70 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {topic.name}
                    </h2>
                    <span className="text-xs font-mono text-slate-500 shrink-0">
                      {topic.recentPaperCount !== null
                        ? `${topic.recentPaperCount.toLocaleString()} works`
                        : 'OpenAlex index'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {topic.overview}
                  </p>
                  <p className="text-xs text-slate-500 pt-1">
                    Concepts: {topic.keyConcepts.slice(0, 3).join(' · ')}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 group-hover:translate-x-0.5 transition-transform">
                  Explore topic dossier
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
