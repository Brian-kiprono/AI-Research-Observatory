import React, { useEffect, useState } from 'react';
import { Bot, Search, Send } from 'lucide-react';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { observatoryApi } from '../../services/api/client.ts';
import type { AssistantResponse, ResearchPaper } from '../../types/research.ts';

export default function AssistantPage() {
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [contextQuery, setContextQuery] = useState('transformer attention');
  const [retrievedPapers, setRetrievedPapers] = useState<ResearchPaper[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [loadingContext, setLoadingContext] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [response, setResponse] = useState<AssistantResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    observatoryApi
      .getHealth()
      .then((h) => setAiConfigured(h.aiConfigured))
      .catch(() => setAiConfigured(false));

    void loadContextPapers('transformer attention');
  }, []);

  const loadContextPapers = async (q: string) => {
    setLoadingContext(true);
    try {
      const res = await observatoryApi.getPapers({ q, sort: 'relevance', page: 1, pageSize: 5 });
      setRetrievedPapers(res.items);
      setSelectedIds(res.items.slice(0, 3).map((p) => p.id));
    } catch {
      // Handled gracefully
    } finally {
      setLoadingContext(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 6),
    );
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setSubmitting(true);
    setError(null);

    const contextItems = retrievedPapers
      .filter((p) => selectedIds.includes(p.id) && p.abstract)
      .map((p) => ({
        title: p.title,
        provider: p.sourceProvider,
        url: p.officialUrl,
        excerpt: (p.abstract ?? '').slice(0, 2000),
      }));

    try {
      const res = await observatoryApi.askResearchAssistant({
        question: question.trim(),
        contextItems,
      });
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-cyan-500" />
          Grounded Research Assistant
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Retrieval-augmented scientific Q&A grounded strictly in selected publication abstracts.
          Every claim is linked to its primary source, and insufficient evidence is explicitly
          reported.
        </p>
      </div>

      {aiConfigured === false && (
        <div className="border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20 rounded-lg p-4 text-xs text-amber-900 dark:text-amber-200">
          Server-side <code className="font-mono">GEMINI_API_KEY</code> is not yet configured in the
          runtime Secrets panel. You can still retrieve and inspect primary source abstracts below.
        </div>
      )}

      {/* Step 1: Retrieve Grounding Evidence */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold">1. Select Grounding Literature</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadContextPapers(contextQuery);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={contextQuery}
              onChange={(e) => setContextQuery(e.target.value)}
              placeholder="Retrieve papers to ground the assistant..."
              aria-label="Retrieve grounding papers"
              className="w-full h-9 pl-9 pr-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
          </div>
          <button
            type="submit"
            disabled={loadingContext}
            className="h-9 px-4 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500"
          >
            {loadingContext ? 'Loading...' : 'Retrieve'}
          </button>
        </form>

        <div className="space-y-2">
          {retrievedPapers.map((paper) => {
            const checked = selectedIds.includes(paper.id);
            return (
              <label
                key={paper.id}
                className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer text-xs transition-colors ${
                  checked
                    ? 'border-cyan-500 bg-cyan-500/5'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSelect(paper.id)}
                  className="mt-0.5"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{paper.title}</p>
                  <p className="text-slate-500 mt-0.5">
                    {paper.sourceProvider} · {paper.publishedDate}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Step 2: Ask Grounded Question */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold">
          2. Ask a Question ({selectedIds.length} sources selected)
        </h2>
        <form onSubmit={handleAsk} className="space-y-3">
          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Compare the key methodological mechanisms described across the selected papers."
            className="w-full p-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
          />
          <button
            type="submit"
            disabled={submitting || !question.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Synthesizing grounded answer...' : 'Ask Assistant'}
          </button>
        </form>

        {error && (
          <p role="alert" className="text-xs text-amber-600 dark:text-amber-300">
            {error}
          </p>
        )}

        {response && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-mono text-slate-500">
              Evidence Assessment:{' '}
              {response.evidenceSufficient
                ? 'Sufficient evidence in selected abstracts'
                : 'Insufficient evidence in selected abstracts'}
            </p>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {response.answer}
            </p>
            {response.citations.length > 0 && (
              <div className="pt-2 space-y-1">
                <p className="text-xs font-semibold text-slate-500">Cited Sources:</p>
                <ul className="space-y-1 text-xs">
                  {response.citations.map((c, idx) => (
                    <li key={idx}>
                      <ExternalLink
                        href={c.url}
                        className="text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        [{idx + 1}] {c.title} ({c.provider})
                      </ExternalLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
