import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ErrorState, LoadingSkeletonList } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { observatoryApi } from '../../services/api/client.ts';
import type {
  AIModelRecord,
  ResearchInstitution,
  ResearchPaper,
  ResearchTopic,
} from '../../types/research.ts';

export default function TopicDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [topic, setTopic] = useState<ResearchTopic | null>(null);
  const [relatedPapers, setRelatedPapers] = useState<ResearchPaper[]>([]);
  const [relatedModels, setRelatedModels] = useState<AIModelRecord[]>([]);
  const [relatedInstitutions, setRelatedInstitutions] = useState<ResearchInstitution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setLoading(true);
    observatoryApi
      .getTopicDetail(slug, controller.signal)
      .then((res) => {
        setTopic(res.topic);
        setRelatedPapers(res.relatedPapers);
        setRelatedModels(res.relatedModels);
        setRelatedInstitutions(res.relatedInstitutions);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Topic not found.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [slug]);

  if (loading) return <LoadingSkeletonList count={3} />;
  if (error || !topic) {
    return (
      <div className="space-y-4">
        <Link to="/topics" className="inline-flex items-center gap-1.5 text-xs text-cyan-500">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Topics
        </Link>
        <ErrorState message={error || 'Topic not found.'} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Link
        to="/topics"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Topics
      </Link>

      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {topic.name}
          </h1>
          <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            {topic.recentPaperCount !== null
              ? `${topic.recentPaperCount.toLocaleString()} indexed works`
              : 'OpenAlex Topic'}
          </span>
        </div>
        <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          {topic.overview}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Key Concepts
            </h2>
            <ul className="list-disc list-inside space-y-1 text-sm text-slate-600 dark:text-slate-400">
              {topic.keyConcepts.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Important Terminology
            </h2>
            <dl className="space-y-2.5 text-xs">
              {topic.terminology.map((item) => (
                <div key={item.term}>
                  <dt className="font-semibold text-slate-800 dark:text-slate-200">{item.term}</dt>
                  <dd className="text-slate-600 dark:text-slate-400 mt-0.5">{item.definition}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Related Research Publications
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {relatedPapers.map((paper) => (
            <article
              key={paper.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 space-y-2"
            >
              <p className="text-xs font-mono text-slate-500">
                {paper.publishedDate} · {paper.sourceProvider}
              </p>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Link
                  to={`/research/paper?id=${encodeURIComponent(paper.id)}`}
                  className="hover:text-cyan-500"
                >
                  {paper.title}
                </Link>
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {paper.authors.slice(0, 4).join(', ')}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Related Models
          </h2>
          {relatedModels.map((m) => (
            <Link
              key={m.id}
              to={`/models/detail?id=${encodeURIComponent(m.id)}`}
              className="block border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 hover:border-cyan-500/60"
            >
              <h3 className="text-sm font-semibold">{m.name}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {m.organization} · {m.modalities.join(', ')}
              </p>
            </Link>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Active Research Institutions
          </h2>
          {relatedInstitutions.map((inst) => (
            <div
              key={inst.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-4 flex items-center justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-semibold">{inst.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{inst.country}</p>
              </div>
              <ExternalLink
                href={inst.officialWebsite}
                className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline shrink-0"
              >
                Website
              </ExternalLink>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
