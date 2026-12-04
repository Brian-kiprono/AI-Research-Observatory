import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ErrorState,
  LoadingSkeletonList,
  SourceAttributionBanner,
} from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { observatoryApi } from '../../services/api/client.ts';
import type { ResearchInstitution } from '../../types/research.ts';

export default function InstitutionsPage() {
  const [institutions, setInstitutions] = useState<ResearchInstitution[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [sourceMode, setSourceMode] = useState('live');
  const [providers, setProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    observatoryApi
      .getInstitutions(controller.signal)
      .then((res) => {
        setInstitutions(res.items);
        setSourceMode(res.sourceMode);
        setProviders(res.providers);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load institutions.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const filtered = institutions.filter(
    (inst) => typeFilter === 'all' || inst.type === typeFilter,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Research Institutions & Laboratories
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Verified academic laboratories, corporate AI research divisions, and non-profit
          scientific institutes enriched with live OpenAlex publication metrics.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'Academic Laboratory', 'Corporate Research Lab', 'Non-Profit Institute'].map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                typeFilter === t
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {t === 'all' ? 'All Institutions' : t}
            </button>
          ),
        )}
      </div>

      {providers.length > 0 && (
        <SourceAttributionBanner sourceMode={sourceMode} providers={providers} />
      )}

      {error && <ErrorState message={error} />}

      {loading ? (
        <LoadingSkeletonList count={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((inst) => (
            <article
              key={inst.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <p className="text-xs font-mono text-slate-500">
                  {inst.type} · {inst.country}
                </p>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {inst.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {inst.description}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Focus: {inst.focusAreas.join(' · ')}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 space-y-2 text-xs">
                <div className="flex flex-wrap gap-4 font-mono text-slate-500">
                  <span>
                    Indexed works:{' '}
                    {inst.worksCount !== null ? inst.worksCount.toLocaleString() : 'Not available'}
                  </span>
                  <span>
                    Citations:{' '}
                    {inst.citedByCount !== null
                      ? inst.citedByCount.toLocaleString()
                      : 'Not available'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/research?q=${encodeURIComponent(inst.shortName)}`}
                    className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    Explore publications
                  </Link>
                  <ExternalLink
                    href={inst.officialWebsite}
                    className="text-slate-600 dark:text-slate-300 hover:underline"
                  >
                    Official website
                  </ExternalLink>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
