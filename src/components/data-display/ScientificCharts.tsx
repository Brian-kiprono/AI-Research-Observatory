import type { ResearchTopic } from '../../types/research.ts';

/**
 * Lightweight SVG bar chart visualizing real OpenAlex indexed paper volume per research topic.
 * Renders only when real numeric counts are available.
 */
export function TopicVolumeChart({ topics }: { topics: ResearchTopic[] }) {
  const valid = topics.filter(
    (t): t is ResearchTopic & { recentPaperCount: number } =>
      typeof t.recentPaperCount === 'number' && t.recentPaperCount > 0,
  );

  if (valid.length === 0) {
    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-white dark:bg-[#0D111A]">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Topic Publication Volume (OpenAlex Index)
        </p>
        <p className="text-sm text-slate-500 mt-2">
          Live OpenAlex volume counts are unavailable in snapshot mode.
        </p>
      </div>
    );
  }

  const maxCount = Math.max(...valid.map((t) => t.recentPaperCount), 1);

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-white dark:bg-[#0D111A]">
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Indexed Scholarly Volume by Research Area
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live work counts queried from OpenAlex Works API
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
          n = {valid.length} areas
        </span>
      </div>

      <div className="space-y-3" role="img" aria-label="Bar chart of OpenAlex indexed works by research topic">
        {valid.map((topic) => {
          const widthPct = Math.max(6, Math.round((topic.recentPaperCount / maxCount) * 100));
          return (
            <div key={topic.id} className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-700 dark:text-slate-300 truncate">{topic.name}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {topic.recentPaperCount.toLocaleString()} works
                </span>
              </div>
              <div className="h-2 w-full rounded bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                <div
                  className="h-full rounded bg-cyan-600 dark:bg-cyan-500 transition-all duration-300"
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
